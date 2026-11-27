import * as assert from "node:assert";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as vscode from "vscode";
import { Session } from "../../src/extension/session";

function memento(): vscode.Memento {
	const values = new Map<string, unknown>();
	return {
		keys: () => [...values.keys()],
		get: <T>(key: string, fallback?: T) =>
			(values.has(key) ? values.get(key) : fallback) as T,
		update: async (key: string, value: unknown) => {
			values.set(key, value);
		},
	};
}

suite("Session freeze", () => {
	let file: string;
	let root: vscode.Uri;

	setup(async () => {
		const folder = vscode.workspace.workspaceFolders?.[0];
		assert.ok(folder);
		root = folder.uri;
		const dir = await fs.mkdtemp(path.join(os.tmpdir(), "ariad-"));
		file = path.join(dir, "01-task.md");
		await fs.copyFile(
			path.join(
				root.fsPath,
				"src/core/walkthrough/fixtures/2-feat-team-artifacts.md",
			),
			file,
		);
	});

	test("a frozen session survives reload without its file; an unparsable file closes it on unfreeze", async () => {
		const store = memento();
		const session = new Session(store, root);
		await session.open(vscode.Uri.file(file), "feat-a");
		await session.setPage(2);

		await session.sync("main");
		assert.strictEqual(session.state.kind, "frozen");

		// A reload while frozen keeps the cached page, even with the file gone.
		await fs.rm(file);
		const reloaded = new Session(store, root);
		await reloaded.restore("feat-a");
		const frozen = reloaded.state;
		assert.ok(frozen.kind === "frozen");
		assert.strictEqual(frozen.page, 2);
		assert.strictEqual(frozen.cached.stops.length, 4);

		await fs.writeFile(file, "");
		await reloaded.sync("feat-a");
		// Branch matches and the file exists, but it no longer parses.
		assert.strictEqual(reloaded.state.kind, "none");
	});

	test("unfreezes on the same page once the branch matches again", async () => {
		const session = new Session(memento(), root);
		await session.open(vscode.Uri.file(file), "feat-a");
		await session.setPage(3);
		await session.sync("main");
		await session.sync("feat-a");
		const state = session.state;
		assert.ok(state.kind === "open");
		assert.strictEqual(state.page, 3);
	});

	test("a missing file freezes even on the open branch", async () => {
		const session = new Session(memento(), root);
		await session.open(vscode.Uri.file(file), "feat-a");
		await fs.rm(file);
		await session.sync("feat-a");
		assert.strictEqual(session.state.kind, "frozen");
	});

	test("a file change returns to page 0, and a parse error closes", async () => {
		const session = new Session(memento(), root);
		await session.open(vscode.Uri.file(file), "feat-a");
		await session.setPage(3);
		await session.reload();
		const state = session.state;
		assert.ok(state.kind === "open");
		assert.strictEqual(state.page, 0);

		await fs.writeFile(file, "");
		await session.reload();
		assert.strictEqual(session.state.kind, "none");
	});
});
