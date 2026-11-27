import * as vscode from "vscode";
import { parseAnchor } from "../core/anchor";
import { resolveSymbol } from "./resolve";

let latest = 0;

/** Opens a repo-relative anchor in a preview tab of the active group, cursor on the symbol. */
export async function openAnchor(root: vscode.Uri, raw: string): Promise<void> {
	// Opens are async; an older one must not replace a newer one.
	const request = ++latest;
	const anchor = parseAnchor(raw);
	if (anchor.removed) {
		void vscode.window.showInformationMessage(
			`Ariad: removed anchors are not supported yet: ${raw}`,
		);
		return;
	}
	let document: vscode.TextDocument;
	try {
		document = await vscode.workspace.openTextDocument(
			vscode.Uri.joinPath(root, anchor.path),
		);
	} catch {
		void vscode.window.showWarningMessage(`Ariad: file not found: ${raw}`);
		return;
	}
	let position = new vscode.Position(0, 0);
	if (anchor.symbol) {
		const found = await resolveSymbol(document, anchor.symbol);
		if (found.position) position = found.position;
		if (!found.serverReady)
			void vscode.window.showWarningMessage(
				`Ariad: language server not ready, position may be approximate; click again: ${raw}`,
			);
		else if (!found.position)
			void vscode.window.showWarningMessage(`Ariad: symbol not found: ${raw}`);
	}
	if (request !== latest) return;
	await vscode.window.showTextDocument(document, {
		preview: true,
		viewColumn: vscode.ViewColumn.Active,
		selection: new vscode.Range(position, position),
	});
}
