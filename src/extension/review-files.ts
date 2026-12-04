import * as path from "node:path";
import * as vscode from "vscode";
import { type Badge, badge } from "../core/review/badge";
import { merge } from "../core/review/merge";
import { parseReviewSet } from "../core/review/model";
import { renderTask } from "../core/review/render-task";
import { parseWalkthrough } from "../core/walkthrough/parse";
import { sections } from "../core/walkthrough/sections";
import type { Baselines } from "./baselines";
import { collectReview, type ReviewSource } from "./collect-review";
import type { Comments } from "./comments";
import type { Drafts } from "./drafts";
import type { Git } from "./git";

/** The open walkthrough with its stored path and the branch it was opened on. */
export interface ReviewTarget extends ReviewSource {
	branch: string;
}

/** A task walkthrough by stored path, and the branch whose reviews folder holds its review files. */
type TaskRef = Pick<ReviewTarget, "path" | "branch">;

/** Emit and restore of `.agent-temp/<branch>/reviews/<task-id>.{json,md}`, and the list badge that their existence gates. */
export class ReviewFiles {
	constructor(
		private readonly root: vscode.Uri,
		private readonly git: Git,
		private readonly drafts: Drafts,
		private readonly comments: Comments,
		private readonly baselines: Baselines,
	) {}

	/** Whether the review `.json` exists: enables Restore, and gates the list badge. */
	async hasReview(task: TaskRef): Promise<boolean> {
		return exists(this.files(task).json);
	}

	/** The list badge for a repo-relative task walkthrough. Parses it only when its review exists. */
	async badge(task: TaskRef): Promise<Badge | undefined> {
		if (!(await this.hasReview(task))) return undefined;
		return badge(
			this.baselines.get(task.path),
			await this.quietSections(task.path),
		);
	}

	/**
	 * Asks before overwriting an earlier emit, then snapshots the walkthrough and clears the drafts and threads.
	 * `true` only when it wrote the files: `false` on empty drafts or a cancelled overwrite.
	 */
	async emit(target: ReviewTarget): Promise<boolean> {
		if (this.drafts.isEmpty) return false;
		const { json, md } = this.files(target);
		if ((await exists(json)) || (await exists(md))) {
			const choice = await vscode.window.showWarningMessage(
				`Overwrite the review already emitted for ${taskId(target)}?`,
				{ modal: true },
				"Overwrite",
			);
			if (choice !== "Overwrite") return false;
		}
		const set = await collectReview(
			this.root,
			this.git,
			target,
			this.drafts.value,
		);
		const preamble = vscode.workspace
			.getConfiguration("ariad")
			.get<string>("preamble", "");
		await vscode.workspace.fs.createDirectory(this.dir(target));
		await write(json, `${JSON.stringify(set, null, 2)}\n`);
		await write(md, renderTask(set, preamble));
		await this.baselines.set(target.path, target.walkthrough);
		await this.drafts.clear();
		this.comments.rebuild();
		return true;
	}

	/** Merges the emitted review into the drafts, then deletes both files. */
	async restore(target: ReviewTarget): Promise<void> {
		const { json, md } = this.files(target);
		const text = new TextDecoder().decode(
			await vscode.workspace.fs.readFile(json),
		);
		await this.drafts.replace(merge(this.drafts.value, parseReviewSet(text)));
		this.comments.rebuild();
		for (const uri of [json, md])
			if (await exists(uri)) await vscode.workspace.fs.delete(uri);
	}

	// The list shows no errors: a walkthrough that doesn't parse reports it when opened.
	private async quietSections(storedPath: string) {
		try {
			const bytes = await vscode.workspace.fs.readFile(
				vscode.Uri.joinPath(this.root, storedPath),
			);
			return sections(parseWalkthrough(new TextDecoder().decode(bytes)));
		} catch {
			return undefined;
		}
	}

	private dir({ branch }: TaskRef): vscode.Uri {
		return vscode.Uri.joinPath(this.root, ".agent-temp", branch, "reviews");
	}

	private files(target: TaskRef) {
		const dir = this.dir(target);
		const id = taskId(target);
		return {
			json: vscode.Uri.joinPath(dir, `${id}.json`),
			md: vscode.Uri.joinPath(dir, `${id}.md`),
		};
	}
}

function taskId({ path: stored }: TaskRef): string {
	return path.basename(stored, ".md");
}

async function exists(uri: vscode.Uri): Promise<boolean> {
	try {
		await vscode.workspace.fs.stat(uri);
		return true;
	} catch {
		return false;
	}
}

function write(uri: vscode.Uri, text: string) {
	return vscode.workspace.fs.writeFile(uri, new TextEncoder().encode(text));
}
