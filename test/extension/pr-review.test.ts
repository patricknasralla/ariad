import * as assert from "node:assert";
import * as vscode from "vscode";
import { parseWalkthrough } from "../../src/core/walkthrough/parse";
import { Baselines } from "../../src/extension/baselines";
import { Comments } from "../../src/extension/comments";
import { Drafts } from "../../src/extension/drafts";
import { createGit, type Git } from "../../src/extension/git";
import { PrReview } from "../../src/extension/pr-review";
import { memento } from "./memento";

const BASE = "87d343cd683395d35093dc46e0559756ea12fcbf";

suite("PR review", () => {
	let git: Git;
	let comments: Comments;
	// biome-ignore lint/style/noNonNullAssertion: the test workspace is the repo.
	const root = vscode.workspace.workspaceFolders![0]!.uri;
	const drafts = new Drafts(memento(), () => {});
	const fixture = vscode.Uri.joinPath(
		root,
		"src/core/walkthrough/__test__/fixtures/2-feat-team-artifacts.md",
	);

	suiteSetup(async () => {
		git = await createGit();
		comments = new Comments(root, git, drafts, () => undefined);
	});
	suiteTeardown(() => {
		comments.dispose();
		git.dispose();
	});

	test("copy keeps the drafts and marks them copied until the next change", async () => {
		const baselines = new Baselines(memento());
		const review = new PrReview(root, git, drafts, comments, baselines);
		const walkthrough = parseWalkthrough(
			new TextDecoder().decode(await vscode.workspace.fs.readFile(fixture)),
		);
		const { id } = await drafts.add({
			file: "package.json",
			side: "new",
			selection: { kind: "line", line: 1 },
			body: "Brace.",
		});
		const path = "docs/walkthroughs/1-x.md";
		await review.copy({ walkthrough: { ...walkthrough, base: BASE }, path });
		const text = await vscode.env.clipboard.readText();
		assert.ok(text.startsWith("## Review: Team artifacts\n"), text);
		assert.ok(baselines.get(path));
		assert.ok(text.includes("Brace."));
		assert.strictEqual(drafts.value.comments.length, 1);
		assert.ok(drafts.value.copiedSinceEdit);

		await drafts.setBody(id, "Brace!");
		assert.ok(!drafts.value.copiedSinceEdit);

		// A change while copying wasn't in the clipboard, so it isn't marked copied.
		const copied = drafts.value;
		await drafts.setGeneral("Typed mid-copy.");
		await drafts.markCopied(copied);
		assert.ok(!drafts.value.copiedSinceEdit);
	});
});
