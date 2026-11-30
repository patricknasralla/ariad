import * as assert from "node:assert";
import * as vscode from "vscode";
import { hunkRanges } from "../../src/core/hunks";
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

	test("only the diff hunks in PR mode, per side; a file absent at Base is whole", async () => {
		walkthrough = { base: BASE, mode: "pr" };
		const changed = vscode.Uri.joinPath(root, "package.json");
		const hunks = hunkRanges(await git.diffWith(BASE, changed));
		const lines = (ranges: vscode.Range[]) =>
			ranges.map((r) => [r.start.line + 1, r.end.line + 1]);
		assert.ok(hunks.new.length > 0 && hunks.old.length > 0);
		assert.deepStrictEqual(
			lines((await ranges(changed)).result),
			hunks.new.map((h) => [h.start, h.end]),
		);
		assert.deepStrictEqual(
			lines((await ranges(git.gitUri(changed, BASE))).result),
			hunks.old.map((h) => [h.start, h.end]),
		);
		// `comments.ts` was added after BASE.
		const added = vscode.Uri.joinPath(root, "src/extension/comments.ts");
		const { document, result } = await ranges(added);
		assert.deepStrictEqual(lines(result), [[1, document.lineCount]]);
	});
});
