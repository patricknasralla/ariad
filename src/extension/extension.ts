import * as vscode from "vscode";
import type { WebviewMessage } from "../shared/messages";
import { discover } from "./walkthrough-files";
import { createGit } from "./git";
import { WalkthroughView } from "./view";

export async function activate(
	context: vscode.ExtensionContext,
): Promise<void> {
	const root = vscode.workspace.workspaceFolders?.[0]?.uri;
	if (!root) return;
	const git = await createGit();

	let refreshCount = 0;
	const refresh = async () => {
		// A slower, older refresh must not overwrite a newer one.
		const count = ++refreshCount;
		const branch = git.branch();
		const list = await discover(root, branch);
		if (count === refreshCount) view.post({ type: "list", branch, ...list });
	};

	const onWebviewMessage = (message: WebviewMessage) => {
		switch (message.type) {
			case "ready":
			case "refresh":
				void refresh();
				break;
			case "openPicker":
				void vscode.window.showOpenDialog({
					defaultUri: root,
					canSelectMany: false,
					filters: { Markdown: ["md"] },
				});
				break;
			case "open":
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
