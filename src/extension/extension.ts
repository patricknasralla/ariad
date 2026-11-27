import * as path from "node:path";
import * as vscode from "vscode";
import type { WebviewMessage } from "../shared/messages";
import { firstAnchor } from "../core/walkthrough/first-anchor";
import { discover } from "./walkthrough-files";
import { registerDiffMode } from "./diff-mode";
import { createGit } from "./git";
import { openAnchor } from "./navigate";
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
	// The open walkthrough's `Base`; undefined unless open (not frozen).
	const openBase = () => {
		const state = session.state;
		return state.kind === "open" ? state.cached.base : undefined;
	};
	const diffMode = registerDiffMode(git, openBase, () => void refresh());
	const openIn = (anchor: string) => {
		const base = openBase();
		if (base === undefined) return;
		void openAnchor(root, anchor, { git, base, diff: diffMode.on });
	};

	let refreshCount = 0;
	// Projects the session state onto the view, the context key and the file watcher.
	const refresh = async () => {
		// A slower, older refresh must not overwrite a newer one.
		const count = ++refreshCount;
		const state = session.state;
		watchOpenFile();
		void vscode.commands.executeCommand(
			"setContext",
			"ariad.walkthroughOpen",
			state.kind === "open",
		);
		if (state.kind !== "none") {
			view.post({
				type: "walkthrough",
				model: state.cached,
				page: state.page,
				frozen: state.kind === "frozen",
				diff: diffMode.on,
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
				void session.close().then(refresh);
				break;
			}
			case "close":
				void session.close().then(refresh);
				break;
			case "diff":
				void diffMode.set(message.on);
				break;
		}
	};

	const view = new WalkthroughView(context.extensionUri, onWebviewMessage);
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
