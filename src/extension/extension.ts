import * as vscode from "vscode";
import type { WebviewMessage } from "../shared/messages";
import { firstAnchor } from "../core/walkthrough/first-anchor";
import { discover } from "./walkthrough-files";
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
	await session.restore();

	let refreshCount = 0;
	const refresh = async () => {
		// A slower, older refresh must not overwrite a newer one.
		const count = ++refreshCount;
		const current = session.current();
		if (current) {
			view.post({
				type: "walkthrough",
				model: current.walkthrough,
				page: current.page,
			});
			return;
		}
		const branch = git.branch();
		const list = await discover(root, branch);
		if (count === refreshCount && !session.current())
			view.post({ type: "list", branch, ...list });
	};

	const jump = () => {
		const current = session.current();
		const anchor = current && firstAnchor(current.walkthrough, current.page);
		if (anchor) void openAnchor(root, anchor);
	};

	const open = async (uri: vscode.Uri) => {
		await session.open(uri, git.branch());
		await refresh();
		jump();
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
				void openAnchor(root, message.anchor);
				break;
			case "node":
				void session.setPage(message.stop).then(() => {
					void refresh();
					void openAnchor(root, message.anchor);
				});
				break;
			case "mermaidError": {
				const state = session.state;
				const where = state.kind === "open" ? `${state.path}: ` : "";
				void vscode.window.showErrorMessage(
					`Ariad: ${where}diagram failed to render: ${message.message}`,
				);
				void session.close().then(refresh);
				break;
			}
			case "close":
				void session.close().then(refresh);
				break;
		}
	};

	const view = new WalkthroughView(context.extensionUri, onWebviewMessage);
	// Fast `mkdir -p` / `rm -r` are reported as one event on the top new or deleted
	// folder, so the glob covers `docs` and `.agent-temp` themselves.
	const watcher = vscode.workspace.createFileSystemWatcher(
		new vscode.RelativePattern(root, "{docs,.agent-temp}/**"),
		false,
		true,
		false,
	);
	watcher.onDidCreate(refresh);
	watcher.onDidDelete(refresh);

	context.subscriptions.push(
		git,
		watcher,
		// The watcher can miss files inside directories created by one `mkdir -p`.
		vscode.window.onDidChangeWindowState((state) => {
			if (state.focused) void refresh();
		}),
		git.onBranchChange(refresh),
		vscode.window.registerWebviewViewProvider(WalkthroughView.id, view),
	);
}
