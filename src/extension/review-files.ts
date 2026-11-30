import * as path from "node:path";
import * as vscode from "vscode";
import { merge } from "../core/review/merge";
import { parseReviewSet } from "../core/review/model";
import { renderTask } from "../core/review/render-task";
import type { Baselines } from "./baselines";
import { collectReview, type ReviewSource } from "./collect-review";
import type { Comments } from "./comments";
import type { Drafts } from "./drafts";
import type { Git } from "./git";

/** The open walkthrough with its stored path and the branch it was opened on. */
export interface ReviewTarget extends ReviewSource {
	branch: string;
}

/** Emit and restore of `.agent-temp/<branch>/reviews/<task-id>.{json,md}`. */
export class ReviewFiles {
	constructor(
		private readonly root: vscode.Uri,
		private readonly git: Git,
		private readonly drafts: Drafts,
		private readonly comments: Comments,
		private readonly baselines: Baselines,
	) {}

	async canRestore(target: ReviewTarget): Promise<boolean> {
		return exists(this.files(target).json);
	}

	/** Asks before overwriting an earlier emit, then snapshots the walkthrough and clears the drafts and threads. */
	async emit(target: ReviewTarget): Promise<void> {
		if (this.drafts.isEmpty) return;
		const { json, md } = this.files(target);
		if ((await exists(json)) || (await exists(md))) {
			const choice = await vscode.window.showWarningMessage(
				`Overwrite the review already emitted for ${taskId(target)}?`,
				{ modal: true },
				"Overwrite",
			);
			if (choice !== "Overwrite") return;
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

	private dir({ branch }: ReviewTarget): vscode.Uri {
		return vscode.Uri.joinPath(this.root, ".agent-temp", branch, "reviews");
	}

	private files(target: ReviewTarget) {
		const dir = this.dir(target);
		const id = taskId(target);
		return {
			json: vscode.Uri.joinPath(dir, `${id}.json`),
			md: vscode.Uri.joinPath(dir, `${id}.md`),
		};
	}
}

function taskId({ path: stored }: ReviewTarget): string {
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
