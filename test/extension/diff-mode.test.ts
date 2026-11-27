import * as assert from "node:assert";
import * as vscode from "vscode";
import { EMPTY_SCHEME, flip, showDiff } from "../../src/extension/diff-mode";
import { createGit, type Git } from "../../src/extension/git";
import { openAnchor } from "../../src/extension/navigate";

// The first commit of this repo, which the test workspace is.
const BASE = "87d343cd683395d35093dc46e0559756ea12fcbf";

suite("diff mode", () => {
	let git: Git;
	// biome-ignore lint/style/noNonNullAssertion: the test workspace is the repo.
	const root = vscode.workspace.workspaceFolders![0]!.uri;
	const file = (p: string) => vscode.Uri.joinPath(root, p);
	const activeDiff = () => {
		const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
		assert.ok(input instanceof vscode.TabInputTextDiff);
		return input;
	};

	suiteSetup(async () => {
		await vscode.extensions.getExtension("patrick-nasralla.ariad")?.activate();
		git = await createGit();
	});
	teardown(() =>
		vscode.commands.executeCommand("workbench.action.closeAllEditors"),
	);
	suiteTeardown(() => git.dispose());

	test("a file new since Base diffs against an empty document", async () => {
		await showDiff(git, BASE, file("src/core/anchor.ts"));
		assert.strictEqual(activeDiff().original.scheme, EMPTY_SCHEME);
	});

	test("a removed anchor puts the cursor on the symbol in the base side", async () => {
		await openAnchor(root, "src/extension/extension.ts#activate (removed)", {
			git,
			base: BASE,
			diff: false,
		});
		activeDiff();
		const editor = vscode.window.activeTextEditor;
		assert.strictEqual(editor?.document.uri.scheme, "git");
		assert.strictEqual(editor.selection.active.line, 6);
	});

	test("toggling replaces the tab, keeping the cursor line", async () => {
		const uri = file("src/extension/extension.ts");
		await vscode.window.showTextDocument(uri, {
			preview: false,
			selection: new vscode.Range(10, 0, 10, 0),
		});
		await flip(git, BASE, true);
		assert.strictEqual(activeDiff().modified.toString(), uri.toString());
		await flip(git, BASE, false);
		const group = vscode.window.tabGroups.activeTabGroup;
		// Other suites can leave tabs behind; count only this file's.
		const tabs = group.tabs.filter((t) => t.label.startsWith("extension.ts"));
		assert.deepStrictEqual(
			tabs.map((t) => t.input instanceof vscode.TabInputText),
			[true],
		);
		assert.strictEqual(
			vscode.window.activeTextEditor?.selection.active.line,
			10,
		);
	});
});
