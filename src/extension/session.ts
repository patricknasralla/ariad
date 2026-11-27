import * as path from "node:path";
import * as vscode from "vscode";
import type { Walkthrough } from "../core/walkthrough/model";
import {
	parseWalkthrough,
	WalkthroughParseError,
} from "../core/walkthrough/parse";

/** `path` is repo-storedPath, or absolute for a file outside the workspace. */
export type SessionState =
	| { kind: "none" }
	| { kind: "open"; path: string; branch: string | undefined; page: number };

const KEY = "ariad.session";

export class Session {
	private walkthrough: Walkthrough | undefined;

	constructor(
		private readonly memento: vscode.Memento,
		private readonly root: vscode.Uri,
	) {}

	get state(): SessionState {
		return this.memento.get<SessionState>(KEY, { kind: "none" });
	}

	/** The open walkthrough and page, if any. */
	current(): { walkthrough: Walkthrough; page: number } | undefined {
		const state = this.state;
		if (state.kind !== "open" || !this.walkthrough) return undefined;
		return { walkthrough: this.walkthrough, page: state.page };
	}

	/** Re-parses the persisted walkthrough after a reload. */
	async restore(): Promise<void> {
		const state = this.state;
		if (state.kind !== "open") return;
		this.walkthrough = await this.parse(state.path);
		if (!this.walkthrough) await this.close();
		else if (state.page > this.walkthrough.stops.length) await this.setPage(0);
	}

	/** Shows the parse error and stays closed on failure. */
	async open(uri: vscode.Uri, branch: string | undefined): Promise<void> {
		const storedPath = vscode.workspace.asRelativePath(uri, false);
		const walkthrough = await this.parse(storedPath);
		if (!walkthrough) return;
		this.walkthrough = walkthrough;
		await this.memento.update(KEY, {
			kind: "open",
			path: storedPath,
			branch,
			page: 0,
		} satisfies SessionState);
	}

	async setPage(page: number): Promise<void> {
		const state = this.state;
		if (state.kind !== "open" || !this.walkthrough) return;
		const last = this.walkthrough.stops.length;
		const clamped = Math.max(0, Math.min(page, last));
		if (clamped === state.page) return;
		await this.memento.update(KEY, { ...state, page: clamped });
	}

	async close(): Promise<void> {
		this.walkthrough = undefined;
		await this.memento.update(KEY, { kind: "none" } satisfies SessionState);
	}

	uri(storedPath: string): vscode.Uri {
		return path.isAbsolute(storedPath)
			? vscode.Uri.file(storedPath)
			: vscode.Uri.joinPath(this.root, storedPath);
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
