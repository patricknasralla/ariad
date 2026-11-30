import * as assert from "node:assert";
import * as vscode from "vscode";
import { parseReviewSet } from "../../src/core/review/model";
import type { Walkthrough } from "../../src/core/walkthrough/model";
import { Comments } from "../../src/extension/comments";
import { Drafts } from "../../src/extension/drafts";
import { createGit, type Git } from "../../src/extension/git";
import {
	ReviewFiles,
	type ReviewTarget,
} from "../../src/extension/review-files";
import { memento } from "./memento";

// The first commit of this repo, which the test workspace is; `package.json` exists there.
const BASE = "87d343cd683395d35093dc46e0559756ea12fcbf";
const BRANCH = "ariad-test-review-files";

suite("review files", () => {
	let git: Git;
	let comments: Comments;
	// biome-ignore lint/style/noNonNullAssertion: the test workspace is the repo.
	const root = vscode.workspace.workspaceFolders![0]!.uri;
	const branchDir = vscode.Uri.joinPath(root, ".agent-temp", BRANCH);
	const reviews = vscode.Uri.joinPath(branchDir, "reviews");
	const drafts = new Drafts(memento(), () => {});
	const target = {
		walkthrough: { id: "W1", base: BASE, mode: "task" } as Walkthrough,
		path: `.agent-temp/${BRANCH}/walkthroughs/01-x.md`,
		branch: BRANCH,
	} satisfies ReviewTarget;

	suiteSetup(async () => {
		git = await createGit();
		comments = new Comments(root, git, drafts, () => undefined);
	});
	suiteTeardown(async () => {
		comments.dispose();
		git.dispose();
		await vscode.workspace.fs.delete(branchDir, { recursive: true });
	});

	test("emit takes excerpts from both sides; restore merges and deletes", async () => {
		const files = new ReviewFiles(root, git, drafts, comments);
		const selection = { kind: "line", line: 1 } as const;
		await drafts.add({
			file: "package.json",
			side: "new",
			selection,
			body: "New.",
		});
		await drafts.add({
			file: "package.json",
			side: "old",
			selection,
			body: "Old.",
		});
		await drafts.setGeneral("General.");

		await files.emit(target);
		assert.ok(drafts.isEmpty);
		const json = vscode.Uri.joinPath(reviews, "01-x.json");
		const set = parseReviewSet(
			new TextDecoder().decode(await vscode.workspace.fs.readFile(json)),
		);
		const [current, old] = set.comments;
		assert.strictEqual(current?.language, "json");
		assert.strictEqual(current?.excerpt.lines[0], "{");
		// The old side reads the base commit through its `git:` document.
		const base = new TextDecoder().decode(
			await vscode.workspace.fs.readFile(
				git.gitUri(vscode.Uri.joinPath(root, "package.json"), BASE),
			),
		);
		assert.deepStrictEqual(old?.excerpt.lines, base.split("\n").slice(0, 4));
		assert.ok(await files.canRestore(target));

		await drafts.setGeneral("Later.");
		await files.restore(target);
		assert.strictEqual(drafts.value.general, "General.\n\nLater.");
		assert.deepStrictEqual(
			drafts.value.comments.map((c) => [c.id, c.side, c.body]),
			[
				[1, "new", "New."],
				[2, "old", "Old."],
			],
		);
		assert.ok(!(await files.canRestore(target)));
		await assert.rejects(async () => {
			await vscode.workspace.fs.stat(vscode.Uri.joinPath(reviews, "01-x.md"));
		});
	});
});
