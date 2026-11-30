import { excerpt } from "./excerpt";
import type { Draft, ReviewComment, ReviewSet } from "./model";

/** A draft with its document's `languageId` and current lines. */
export interface DraftSource {
	draft: Draft;
	language: string;
	lines: string[];
}

/** Renumbers from 1 in draft order; the general comment, if not blank, comes last. */
export function buildReview(
	header: Pick<ReviewSet, "walkthrough" | "base">,
	general: string,
	sources: DraftSource[],
): ReviewSet {
	const comments: ReviewComment[] = sources.map(
		({ draft, language, lines }, i) => ({
			id: i + 1,
			anchor: {
				file: draft.file,
				side: draft.side,
				selection: draft.selection,
			},
			language,
			excerpt: excerpt(lines, draft.selection),
			body: draft.body,
		}),
	);
	if (general.trim())
		comments.push({
			id: comments.length + 1,
			anchor: null,
			language: null,
			excerpt: { start: 1, lines: [] },
			body: general,
		});
	return { version: 1, ...header, next_id: comments.length + 1, comments };
}
