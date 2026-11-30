import * as path from "node:path";
import * as vscode from "vscode";
import type { WebviewMessage } from "../shared/messages";
import { firstAnchor } from "../core/walkthrough/first-anchor";
import { discover } from "./walkthrough-files";
import { Baselines } from "./baselines";
import { Comments, registerCommentCommands } from "./comments";
import { registerDiffMode } from "./diff-mode";
import { Drafts } from "./drafts";
import { createGit } from "./git";
import { openAnchor } from "./navigate";
import { PrReview } from "./pr-review";
import { ReviewFiles, type ReviewTarget } from "./review-files";
import { Session } from "./session";
import { WalkthroughView } from "./view";

export async function activate(
	context: vscode.ExtensionContext,
): Promise<void> {
	const root = vscode.workspace.workspaceFolders?.[0]?.uri;
	if (!root) return;
	const git = await createGit();
	const session = new Session(context.workspaceState, root);
	await session.restore(git.branch());
	// Draft changes refresh the footer's button states.
	const drafts = new Drafts(context.workspaceState, () => void refresh());
	// The open walkthrough; undefined unless open (not frozen).
	const openWalkthrough = () => {
		const state = session.state;
		return state.kind === "open" ? state.cached : undefined;
	};
	const openBase = () => openWalkthrough()?.base;
	const comments = new Comments(root, git, drafts, openWalkthrough);
	const baselines = new Baselines(context.workspaceState);
	const reviewFiles = new ReviewFiles(root, git, drafts, comments, baselines);
	const prReview = new PrReview(root, git, drafts, comments, baselines);
	// The open walkthrough that emit, restore, copy and clear act on.
	const reviewTarget = (): ReviewTarget | undefined => {
		const state = session.state;
		if (state.kind !== "open" || state.branch === undefined) return;
		return {
			walkthrough: state.cached,
			path: state.path,
			branch: state.branch,
		};
	};
	// A failure (e.g. a commented file is gone) keeps the drafts. Refreshes after, so a new baseline clears the markers.
	const runReview = (
		mode: "task" | "pr",
		run: (target: ReviewTarget) => Promise<void>,
	) => {
		const target = reviewTarget();
		if (target?.walkthrough.mode !== mode) return;
		run(target)
			.catch((e: unknown) => {
				const message = e instanceof Error ? e.message : String(e);
				void vscode.window.showErrorMessage(`Ariad: ${message}`);
			})
			.finally(() => void refresh());
	};
	const diffMode = registerDiffMode(git, openBase, () => void refresh());
	const openIn = (anchor: string) => {
		const base = openBase();
		if (base === undefined) return;
		void openAnchor(root, anchor, { git, base, diff: diffMode.on });
	};

	let refreshCount = 0;
	// Projects the session state onto the view, the context key, the file watcher and the comment threads.
	const refresh = async () => {
		// A slower, older refresh must not overwrite a newer one.
		const count = ++refreshCount;
		const state = session.state;
		watchOpenFile();
		comments.sync();
		void vscode.commands.executeCommand(
			"setContext",
			"ariad.walkthroughOpen",
			state.kind === "open",
		);
		if (state.kind !== "none") {
			const target = reviewTarget();
			const mode = state.cached.mode;
			const canRestore =
				mode === "task" && !!target && (await reviewFiles.canRestore(target));
			if (count !== refreshCount) return;
			view.post({
				type: "walkthrough",
				model: state.cached,
				page: state.page,
				frozen: state.kind === "frozen",
				diff: diffMode.on,
				footer: {
					mode,
					general: drafts.value.general,
					canEmit: !!target && !drafts.isEmpty,
					canRestore,
					canClear: !!target && drafts.value.copiedSinceEdit,
				},
				changes: baselines.changes(state.path, state.cached),
			});
			return;
		}
		const branch = git.branch();
		const list = await discover(root, branch);
		if (count === refreshCount && session.state.kind === "none")
			view.post({ type: "list", branch, ...list });
	};

	const sync = async () => {
		await session.sync(git.branch());
		await refresh();
	};

	const jump = () => {
		const state = session.state;
		if (state.kind !== "open") return;
		const anchor = firstAnchor(state.cached, state.page);
		if (anchor) openIn(anchor);
	};

	// Drafts aren't kept across Close, so closing with any asks first.
	const close = async () => {
		if (!drafts.isEmpty) {
			const choice = await vscode.window.showWarningMessage(
				"Close the walkthrough and drop its draft comments?",
				{ modal: true },
				"Close",
			);
			if (choice !== "Close") return;
			await drafts.clear();
		}
		await session.close();
		await refresh();
	};

	const open = async (uri: vscode.Uri) => {
		await session.open(uri, git.branch());
		await refresh();
		jump();
	};

	// One watcher on the open walkthrough file, which may be outside the workspace.
	let fileWatcher:
		| { path: string; watcher: vscode.FileSystemWatcher }
		| undefined;
	const watchOpenFile = () => {
		const state = session.state;
		const watched = state.kind === "none" ? undefined : state.path;
		if (fileWatcher?.path === watched) return;
		fileWatcher?.watcher.dispose();
		fileWatcher = undefined;
		if (!watched) return;
		const uri = session.uri(watched);
		const watcher = vscode.workspace.createFileSystemWatcher(
			new vscode.RelativePattern(
				vscode.Uri.file(path.dirname(uri.fsPath)),
				path.basename(uri.fsPath),
			),
		);
		watcher.onDidChange(async () => {
			await session.reload();
			await refresh();
			jump();
		});
		watcher.onDidCreate(sync);
		watcher.onDidDelete(sync);
		fileWatcher = { path: watched, watcher };
	};

	const onWebviewMessage = (message: WebviewMessage) => {
		switch (message.type) {
			case "ready":
			case "refresh":
				void refresh();
				break;
			case "openPicker":
				void vscode.window
					.showOpenDialog({
						defaultUri: root,
						canSelectMany: false,
						filters: { Markdown: ["md"] },
					})
					.then((uris) => uris?.[0] && open(uris[0]));
				break;
			case "open":
				void open(session.uri(message.path));
				break;
			case "page":
				void session.setPage(message.page).then(() => {
					void refresh();
					jump();
				});
				break;
			case "anchor":
				openIn(message.anchor);
				break;
			case "node":
				if (session.state.kind !== "open") break;
				void session.setPage(message.stop).then(() => {
					void refresh();
					openIn(message.anchor);
				});
				break;
			case "mermaidError": {
				const state = session.state;
				const where = state.kind === "none" ? "" : `${state.path}: `;
				void vscode.window.showErrorMessage(
					`Ariad: ${where}diagram failed to render: ${message.message}`,
				);
				void close();
				break;
			}
			case "close":
				void close();
				break;
			case "general":
				void drafts.setGeneral(message.text);
				break;
			case "diff":
				void diffMode.set(message.on);
				break;
			case "emit":
				runReview("task", (target) => reviewFiles.emit(target));
				break;
			case "restore":
				runReview("task", (target) => reviewFiles.restore(target));
				break;
			case "copy":
				runReview("pr", (target) => prReview.copy(target));
				break;
			case "clear":
				runReview("pr", () => prReview.clear());
				break;
			case "copyCode":
				void vscode.env.clipboard.writeText(message.text);
				break;
		}
	};

	const view = new WalkthroughView(context.extensionUri, onWebviewMessage);
	// Also tracks the review files, whose existence enables Restore.
	// Fast `mkdir -p` / `rm -r` are reported as one event on the top new or deleted
	// folder, so the glob covers `docs` and `.agent-temp` themselves. Such a delete
	// can take the open walkthrough with it, so it syncs the session too.
	const watcher = vscode.workspace.createFileSystemWatcher(
		new vscode.RelativePattern(root, "{docs,.agent-temp}/**"),
		false,
		true,
		false,
	);
	watcher.onDidCreate(sync);
	watcher.onDidDelete(sync);

	void refresh();
	context.subscriptions.push(
		git,
		diffMode,
		comments,
		registerCommentCommands(comments),
		watcher,
		{ dispose: () => fileWatcher?.watcher.dispose() },
		// The watcher can miss files inside directories created by one `mkdir -p`.
		vscode.window.onDidChangeWindowState((state) => {
			if (state.focused) void sync();
		}),
		git.onBranchChange(sync),
		vscode.window.registerWebviewViewProvider(WalkthroughView.id, view),
	);
}
