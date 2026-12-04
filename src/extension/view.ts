import * as vscode from "vscode";
import type { HostMessage, WebviewMessage } from "../shared/messages";

export class WalkthroughView implements vscode.WebviewViewProvider {
	static readonly id = "ariad.walkthrough";
	private view: vscode.WebviewView | undefined;

	constructor(
		private readonly extensionUri: vscode.Uri,
		private readonly onMessage: (message: WebviewMessage) => void,
	) {}

	resolveWebviewView(view: vscode.WebviewView): void {
		this.view = view;
		const dist = vscode.Uri.joinPath(this.extensionUri, "dist", "webview");
		view.webview.options = { enableScripts: true, localResourceRoots: [dist] };
		const asset = (name: string) =>
			view.webview.asWebviewUri(vscode.Uri.joinPath(dist, name));
		const csp = view.webview.cspSource;
		// Styles allow 'unsafe-inline' because Mermaid injects a <style> into its SVG; scripts stay bundle-only.
		view.webview.html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${csp}; style-src ${csp} 'unsafe-inline'; img-src ${csp} data:; font-src ${csp};">
<link rel="stylesheet" href="${asset("index.css")}">
</head>
<body>
<div id="app"></div>
<script type="module" src="${asset("index.js")}"></script>
</body>
</html>`;
		view.webview.onDidReceiveMessage(this.onMessage);
		view.onDidDispose(() => {
			this.view = undefined;
		});
	}

	/** Dropped if the view isn't resolved; the webview asks again with `ready`. */
	post(message: HostMessage): void {
		void this.view?.webview.postMessage(message);
	}
}
