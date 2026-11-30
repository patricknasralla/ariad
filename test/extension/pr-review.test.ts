import * as assert from "node:assert";
import * as vscode from "vscode";
import type { Walkthrough } from "../../src/core/walkthrough/model";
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

	suiteSetup(async () => {
		git = await createGit();
		comments = new Comments(root, git, drafts, () => undefined);
	});
	suiteTeardown(() => {
		comments.dispose();
		git.dispose();
	});

	test("copy keeps the drafts and marks them copied until the next change", async () => {
		const review = new PrReview(root, git, drafts, comments);
		const { id } = await drafts.add({
			file: "package.json",
			side: "new",
			selection: { kind: "line", line: 1 },
			body: "Brace.",
		});
		await review.copy({
			walkthrough: { id: "PR1", title: "T", base: BASE } as Walkthrough,
			path: "docs/walkthroughs/1-x.md",
		});
		const text = await vscode.env.clipboard.readText();
		assert.ok(text.startsWith("## Review: T\n"), text);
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
