import * as vscode from "vscode";
import { buildReview, type DraftSource } from "../core/review/build";
import type { DraftSet, ReviewSet } from "../core/review/model";
import type { Walkthrough } from "../core/walkthrough/model";
import { draftUri } from "./comments";
import type { Git } from "./git";

/** The walkthrough under review, with its stored path. */
export interface ReviewSource {
	walkthrough: Walkthrough;
	path: string;
}

/** The drafts as a review, with excerpts from the documents' current text. */
export async function collectReview(
	root: vscode.Uri,
	git: Git,
	{ walkthrough, path }: ReviewSource,
	{ general, comments }: DraftSet,
): Promise<ReviewSet> {
	const sources = await Promise.all(
		comments.map(async (draft): Promise<DraftSource> => {
			const document = await vscode.workspace.openTextDocument(
				draftUri(root, git, draft, walkthrough.base),
			);
			const lines = Array.from(
				{ length: document.lineCount },
				(_, i) => document.lineAt(i).text,
			);
			return { draft, language: document.languageId, lines };
		}),
	);
	return buildReview(
		{
			walkthrough: { id: walkthrough.id, path },
			base: { commit: walkthrough.base },
		},
		general,
		sources,
	);
}
