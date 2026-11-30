import * as vscode from "vscode";
import { renderPr } from "../core/review/render-pr";
import type { Comments } from "./comments";
import type { Drafts } from "./drafts";
import type { Git } from "./git";
import { collectReview, type ReviewSource } from "./collect-review";

/** PR mode's To Clipboard and Clear. */
export class PrReview {
	constructor(
		private readonly root: vscode.Uri,
		private readonly git: Git,
		private readonly drafts: Drafts,
		private readonly comments: Comments,
	) {}

	/** Copies the review and keeps the drafts, enabling Clear. */
	async copy(target: ReviewSource): Promise<void> {
		if (this.drafts.isEmpty) return;
		const head = this.git.head();
		if (!head) throw new Error("no HEAD commit to review at");
		const { walkthrough } = target;
		const copied = this.drafts.value;
		const set = await collectReview(this.root, this.git, target, copied);
		await vscode.env.clipboard.writeText(
			renderPr(set, walkthrough.title ?? walkthrough.id, head),
		);
		await this.drafts.markCopied(copied);
		void vscode.window.showInformationMessage(
			"Ariad: review copied to the clipboard.",
		);
	}

	async clear(): Promise<void> {
		if (!this.drafts.value.copiedSinceEdit) return;
		const choice = await vscode.window.showWarningMessage(
			"Delete all draft comments?",
			{ modal: true },
			"Clear",
		);
		if (choice !== "Clear") return;
		await this.drafts.clear();
		this.comments.rebuild();
	}
}
