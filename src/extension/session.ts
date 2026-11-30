import * as path from "node:path";
import * as vscode from "vscode";
import type { Walkthrough } from "../core/walkthrough/model";
import {
	parseWalkthrough,
	WalkthroughParseError,
} from "../core/walkthrough/parse";

/**
 * `path` is repo-relative, or absolute for a file outside the workspace.
 * `branch` is the branch at open time. `cached` is the last parsed walkthrough.
 */
export type SessionState =
	| { kind: "none" }
	| {
			kind: "open" | "frozen";
			path: string;
			branch: string | undefined;
			page: number;
			cached: Walkthrough;
	  };

type Active = Exclude<SessionState, { kind: "none" }>;

const KEY = "ariad.session";

export class Session {
	constructor(
		private readonly memento: vscode.Memento,
		private readonly root: vscode.Uri,
	) {}

	get state(): SessionState {
		return this.memento.get<SessionState>(KEY, { kind: "none" });
	}

	/**
	 * After a reload: re-parses if live, else freezes on the cached walkthrough.
	 * An `undefined` branch counts as live: git may not have reported it yet, and `sync` runs once it does.
	 */
	async restore(branch: string | undefined): Promise<void> {
		const state = this.state;
		if (state.kind === "none") return;
		if (await this.live(state, branch ?? state.branch))
			await this.reparse(state, state.page);
		else await this.freeze(state);
	}

	/** Freezes when the branch or file no longer matches; unfreezes (re-parsing) when both do. */
	async sync(branch: string | undefined): Promise<void> {
		const state = this.state;
		if (state.kind === "none") return;
		const live = await this.live(state, branch);
		if (!live && state.kind === "open") await this.freeze(state);
		else if (live && state.kind === "frozen")
			await this.reparse(state, state.page);
	}

	/** The file changed on disk: re-parse at page 0. Closes on a parse error. */
	async reload(): Promise<void> {
		const state = this.state;
		if (state.kind === "open") await this.reparse(state, 0);
	}

	/** Shows the parse error and stays closed on failure. */
	async open(uri: vscode.Uri, branch: string | undefined): Promise<void> {
		const storedPath = vscode.workspace.asRelativePath(uri, false);
		const cached = await this.parse(storedPath);
		if (!cached) return;
		await this.memento.update(KEY, {
			kind: "open",
			path: storedPath,
			branch,
			page: 0,
			cached,
		} satisfies SessionState);
	}

	async setPage(page: number): Promise<void> {
		const state = this.state;
		if (state.kind !== "open") return;
		const clamped = Math.max(0, Math.min(page, state.cached.stops.length));
		if (clamped === state.page) return;
		await this.memento.update(KEY, { ...state, page: clamped });
	}

	async close(): Promise<void> {
		await this.memento.update(KEY, { kind: "none" } satisfies SessionState);
	}

	uri(storedPath: string): vscode.Uri {
		return path.isAbsolute(storedPath)
			? vscode.Uri.file(storedPath)
			: vscode.Uri.joinPath(this.root, storedPath);
	}

	private async live(
		state: Active,
		branch: string | undefined,
	): Promise<boolean> {
		if (branch !== state.branch) return false;
		try {
			await vscode.workspace.fs.stat(this.uri(state.path));
			return true;
		} catch {
			return false;
		}
	}

	private async freeze(state: Active): Promise<void> {
		await this.memento.update(KEY, { ...state, kind: "frozen" });
	}

	/** Keeps `page` if still in range, else 0. */
	private async reparse(state: Active, page: number): Promise<void> {
		const cached = await this.parse(state.path);
		if (!cached) return this.close();
		await this.memento.update(KEY, {
			...state,
			kind: "open",
			cached,
			page: page > cached.stops.length ? 0 : page,
		});
	}

	private async parse(storedPath: string): Promise<Walkthrough | undefined> {
		try {
			const bytes = await vscode.workspace.fs.readFile(this.uri(storedPath));
			return parseWalkthrough(new TextDecoder().decode(bytes));
		} catch (e) {
			const where =
				e instanceof WalkthroughParseError
					? `${storedPath}:${e.line}`
					: storedPath;
			const message = e instanceof Error ? e.message : String(e);
			void vscode.window.showErrorMessage(`Ariad: ${where}: ${message}`);
			return undefined;
		}
	}
}
