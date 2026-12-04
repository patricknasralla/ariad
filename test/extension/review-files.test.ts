import * as assert from "node:assert";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { parseReviewSet } from "../../src/core/review/model";
import { parseWalkthrough } from "../../src/core/walkthrough/parse";
import { Baselines } from "../../src/extension/baselines";
import { Comments } from "../../src/extension/comments";
import { Drafts } from "../../src/extension/drafts";
import { createGit, type Git } from "../../src/extension/git";
import {
	ReviewFiles,
	type ReviewTarget,
} from "../../src/extension/review-files";
import { Session } from "../../src/extension/session";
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
	const fixturePath = path.join(
		root.fsPath,
		"src/core/walkthrough/__test__/fixtures/2-feat-team-artifacts.md",
	);
	let fixture: string;
	let target: ReviewTarget;

	suiteSetup(async () => {
		fixture = (await fs.readFile(fixturePath, "utf8"))
			.replace("`48a8ec9`", `\`${BASE}\``)
			.replace("Context: overview", "Context: fresh");
		target = {
			walkthrough: parseWalkthrough(fixture),
			path: `.agent-temp/${BRANCH}/walkthroughs/01-x.md`,
			branch: BRANCH,
		};
		git = await createGit();
		comments = new Comments(root, git, drafts, () => undefined);
	});
	suiteTeardown(async () => {
		comments.dispose();
		git.dispose();
		await vscode.workspace.fs.delete(branchDir, { recursive: true });
	});

	test("emit takes excerpts from both sides; restore merges and deletes", async () => {
		const files = new ReviewFiles(
			root,
			git,
			drafts,
			comments,
			new Baselines(memento()),
		);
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

		assert.strictEqual(await files.emit(target), true);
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
		assert.ok(await files.hasReview(target));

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
		assert.ok(!(await files.hasReview(target)));
		await assert.rejects(async () => {
			await vscode.workspace.fs.stat(vscode.Uri.joinPath(reviews, "01-x.md"));
		});
	});

	test("emit stores a baseline that later file changes are flagged against; restore keeps it", async () => {
		const store = memento();
		const baselines = new Baselines(store);
		const files = new ReviewFiles(root, git, drafts, comments, baselines);
		const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ariad-"));
		const file = path.join(dir, "02-y.md");
		await fs.writeFile(file, fixture);
		const session = new Session(store, root);
		await session.open(vscode.Uri.file(file), BRANCH);
		const open = () => {
			const state = session.state;
			assert.ok(state.kind === "open");
			return state;
		};
		const { path: stored, cached } = open();
		assert.deepStrictEqual(baselines.changes(stored, cached), {});

		await drafts.setGeneral("General.");
		await files.emit({ walkthrough: cached, path: stored, branch: BRANCH });
		const baseline = baselines.get(stored);
		assert.ok(baseline);
		assert.deepStrictEqual(baselines.changes(stored, cached), {});

		await fs.writeFile(file, fixture.replace("Previously 2.", "Previously 1."));
		await session.reload();
		assert.deepStrictEqual(baselines.changes(stored, open().cached), {
			"D1.3": "changed",
		});

		await files.restore({
			walkthrough: open().cached,
			path: stored,
			branch: BRANCH,
		});
		assert.deepStrictEqual(baselines.get(stored), baseline);
		await drafts.clear();
		await fs.rm(dir, { recursive: true });
	});

	test("emit returns false when it writes nothing; the badge follows the review file and baseline", async () => {
		const files = new ReviewFiles(
			root,
			git,
			drafts,
			comments,
			new Baselines(memento()),
		);
		const stored = `.agent-temp/${BRANCH}/walkthroughs/03-z.md`;
		const file = vscode.Uri.joinPath(root, stored);
		const writeFile = (text: string) =>
			vscode.workspace.fs.writeFile(file, new TextEncoder().encode(text));
		await writeFile(fixture);
		const task = { path: stored, branch: BRANCH };
		const target = { ...task, walkthrough: parseWalkthrough(fixture) };
		assert.strictEqual(await files.badge(task), undefined);

		assert.strictEqual(await files.emit(target), false);
		assert.ok(!(await files.hasReview(task)));

		await drafts.setGeneral("General.");
		assert.strictEqual(await files.emit(target), true);
		assert.strictEqual(await files.badge(task), "emitted");

		await writeFile(fixture.replace("Previously 2.", "Previously 1."));
		assert.strictEqual(await files.badge(task), "updated");
		await writeFile("not a walkthrough");
		assert.strictEqual(await files.badge(task), "emitted");

		// Cancelling the overwrite prompt keeps the drafts.
		await drafts.setGeneral("Again.");
		const prompt = vscode.window.showWarningMessage;
		vscode.window.showWarningMessage = async () => undefined;
		try {
			assert.strictEqual(await files.emit(target), false);
		} finally {
			vscode.window.showWarningMessage = prompt;
		}
		assert.strictEqual(drafts.value.general, "Again.");
		await drafts.clear();
	});
});
