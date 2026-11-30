import * as path from "node:path";
import * as vscode from "vscode";
import type { Git } from "./git";

/** Serves an empty document, standing in for a file absent on one side of a diff. */
export const EMPTY_SCHEME = "ariad-empty";

export interface DiffMode extends vscode.Disposable {
	readonly on: boolean;
	set(on: boolean): Promise<void>;
}

/**
 * Registers the toggle commands and the empty-document provider.
 * `base` is the open walkthrough's `Base`; `onChange` runs after each toggle.
 */
export function registerDiffMode(
	git: Git,
	base: () => string | undefined,
	onChange: () => void,
): DiffMode {
	let on = false;
	void setContext(false);

	const set = async (value: boolean) => {
		const sha = base();
		if (sha === undefined) return;
		on = value;
		await setContext(value);
		onChange();
		await flip(git, sha, value);
	};

	const disposables = [
		vscode.workspace.registerTextDocumentContentProvider(EMPTY_SCHEME, {
			provideTextDocumentContent: () => "",
		}),
		vscode.commands.registerCommand("ariad.diffOn", () => set(true)),
		vscode.commands.registerCommand("ariad.diffOff", () => set(false)),
	];
	return {
		get on() {
			return on;
		},
		set,
		dispose: () => {
			for (const d of disposables) d.dispose();
		},
	};
}

/** Opens a `Base` ↔ working-tree diff in a preview tab of the active group; an absent side is empty. */
export async function showDiff(
	git: Git,
	base: string,
	file: vscode.Uri,
	selection?: vscode.Range,
): Promise<void> {
	const [left, right] = await Promise.all([
		exists(git.gitUri(file, base)),
		exists(file),
	]);
	await vscode.commands.executeCommand(
		"vscode.diff",
		left ?? file.with({ scheme: EMPTY_SCHEME }),
		right ?? file.with({ scheme: EMPTY_SCHEME }),
		`${path.basename(file.fsPath)} (Base ↔ Working)`,
		{ preview: true, viewColumn: vscode.ViewColumn.Active, selection },
	);
}

function setContext(on: boolean) {
	return vscode.commands.executeCommand("setContext", "ariad.diffMode", on);
}

/**
 * Reopens the active tab's working-tree file in the other form and closes the old tab.
 * Only Ariad's own diffs flip back; the cursor is kept only if it's on the working-tree side.
 */
export async function flip(git: Git, base: string, on: boolean): Promise<void> {
	const group = vscode.window.tabGroups.activeTabGroup;
	const tab = group.activeTab;
	const input = tab?.input;
	if (on && input instanceof vscode.TabInputText) {
		if (input.uri.scheme !== "file") return;
		await showDiff(git, base, input.uri, cursorIn(input.uri));
	} else if (!on && input instanceof vscode.TabInputTextDiff) {
		// A deleted file has no plain form.
		if (input.modified.scheme !== "file") return;
		const ours =
			input.original.scheme === EMPTY_SCHEME ||
			input.original.toString() === git.gitUri(input.modified, base).toString();
		if (!ours) return;
		await vscode.window.showTextDocument(input.modified, {
			preview: true,
			viewColumn: vscode.ViewColumn.Active,
			selection: cursorIn(input.modified),
		});
	} else return;
	// A preview tab was already replaced; a pinned one stays behind unless closed.
	if (tab && group.tabs.includes(tab) && group.activeTab !== tab)
		await vscode.window.tabGroups.close(tab);
}

// The cursor of the active editor, if it shows `uri`; the base side's lines don't apply to the working file.
function cursorIn(uri: vscode.Uri): vscode.Range | undefined {
	const editor = vscode.window.activeTextEditor;
	if (editor?.document.uri.toString() !== uri.toString()) return undefined;
	const position = editor.selection.active;
	return new vscode.Range(position, position);
}

async function exists(uri: vscode.Uri): Promise<vscode.Uri | undefined> {
	try {
		await vscode.workspace.fs.stat(uri);
		return uri;
	} catch {
		return undefined;
	}
}
