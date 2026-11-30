import * as vscode from "vscode";
import { parseAnchor } from "../core/anchor";
import { showDiff } from "./diff-mode";
import type { Git } from "./git";
import { resolveSymbol } from "./resolve";

/** Where anchors open: `diff` shows `base` against the working tree. */
export interface OpenTarget {
	git: Git;
	base: string;
	diff: boolean;
}

let latest = 0;

/** Opens a repo-relative anchor in a preview tab of the active group, cursor on the symbol. */
export async function openAnchor(
	root: vscode.Uri,
	raw: string,
	target: OpenTarget,
): Promise<void> {
	// Opens are async; an older one must not replace a newer one.
	const request = ++latest;
	const anchor = parseAnchor(raw);
	const file = vscode.Uri.joinPath(root, anchor.path);
	const uri = anchor.removed ? target.git.gitUri(file, target.base) : file;
	let document: vscode.TextDocument;
	try {
		document = await vscode.workspace.openTextDocument(uri);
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
	const selection = new vscode.Range(position, position);
	if (anchor.removed) {
		await showDiff(target.git, target.base, file);
		if (request === latest) await selectBaseSide(document.uri, selection);
	} else if (target.diff) {
		await showDiff(target.git, target.base, file, selection);
	} else {
		await vscode.window.showTextDocument(document, {
			preview: true,
			viewColumn: vscode.ViewColumn.Active,
			selection,
		});
	}
}

// `vscode.diff` only places the selection on the working-tree side.
async function selectBaseSide(
	uri: vscode.Uri,
	selection: vscode.Range,
): Promise<void> {
	const editor = vscode.window.visibleTextEditors.find(
		(e) => e.document.uri.toString() === uri.toString(),
	);
	if (!editor) return;
	editor.selection = new vscode.Selection(selection.start, selection.end);
	editor.revealRange(selection, vscode.TextEditorRevealType.InCenter);
	await vscode.commands.executeCommand(
		"workbench.action.compareEditor.focusSecondarySide",
	);
}
