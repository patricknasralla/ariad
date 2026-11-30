import * as assert from "node:assert";
import * as vscode from "vscode";
import { Comments, type OpenWalkthrough } from "../../src/extension/comments";
import { Drafts } from "../../src/extension/drafts";
import { createGit, type Git } from "../../src/extension/git";
import { memento } from "./memento";

// The first commit of this repo, which the test workspace is.
const BASE = "87d343cd683395d35093dc46e0559756ea12fcbf";

suite("commenting ranges", () => {
	let git: Git;
	// biome-ignore lint/style/noNonNullAssertion: the test workspace is the repo.
	const root = vscode.workspace.workspaceFolders![0]!.uri;
	const file = vscode.Uri.joinPath(root, "src/extension/extension.ts");
	let walkthrough: ReturnType<OpenWalkthrough>;
	let comments: Comments;

	const ranges = async (uri: vscode.Uri) => {
		const document = await vscode.workspace.openTextDocument(uri);
		const provider = comments.controller.commentingRangeProvider;
		assert.ok(provider);
		const result = await provider.provideCommentingRanges(
			document,
			new vscode.CancellationTokenSource().token,
		);
		assert.ok(Array.isArray(result));
		return { document, result };
	};

	suiteSetup(async () => {
		git = await createGit();
		comments = new Comments(
			root,
			git,
			new Drafts(memento(), () => {}),
			() => walkthrough,
		);
	});
	suiteTeardown(() => {
		comments.dispose();
		git.dispose();
	});

	test("none while no walkthrough is open", async () => {
		walkthrough = undefined;
		assert.deepStrictEqual((await ranges(file)).result, []);
	});

	test("the whole document in task mode, on both sides of the diff", async () => {
		walkthrough = { base: BASE, mode: "task" };
		for (const uri of [file, git.gitUri(file, BASE)]) {
			const { document, result } = await ranges(uri);
			assert.strictEqual(result.length, 1);
			assert.strictEqual(result[0]?.start.line, 0);
			assert.strictEqual(result[0]?.end.line, document.lineCount - 1);
		}
		// A `git:` document at another ref isn't the base side.
		assert.deepStrictEqual((await ranges(git.gitUri(file, "HEAD"))).result, []);
	});
});
