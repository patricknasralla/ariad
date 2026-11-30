export type Side = "old" | "new";

/** 1-based; `col` counts chars. */
export interface Pos {
	line: number;
	col: number;
}

/** Reviewy's selection kinds, 1-based. `chars` is inclusive at both ends. */
export type Selection =
	| { kind: "line"; line: number }
	| { kind: "lines"; start: number; end: number }
	| { kind: "chars"; start: Pos; end: Pos };

/** `file` is repo-relative; `old` is the `Base` side. */
export interface Anchor {
	file: string;
	side: Side;
	selection: Selection;
}

/** A line comment not yet emitted. */
export interface Draft extends Anchor {
	id: number;
	body: string;
}

/** `copiedSinceEdit`: PR mode copied the review and no draft has changed since. */
export interface DraftSet {
	general: string;
	comments: Draft[];
	copiedSinceEdit: boolean;
}

/** Contiguous lines from 1-based `start`: the selected lines plus context. */
export interface Excerpt {
	start: number;
	lines: string[];
}

/** `anchor: null` is the general comment, with a null language and an empty excerpt. */
export interface ReviewComment {
	id: number;
	anchor: Anchor | null;
	language: string | null;
	excerpt: Excerpt;
	body: string;
}

/** The emitted review JSON, schema version 1. */
export interface ReviewSet {
	version: 1;
	walkthrough: { id: string; path: string };
	base: { commit: string };
	next_id: number;
	comments: ReviewComment[];
}

/** Checks only the version and the comments array; the rest of the shape is trusted. */
export function parseReviewSet(text: string): ReviewSet {
	const value: unknown = JSON.parse(text);
	if (
		typeof value !== "object" ||
		value === null ||
		!("version" in value) ||
		value.version !== 1 ||
		!("comments" in value) ||
		!Array.isArray(value.comments)
	)
		throw new Error("not a version 1 review file");
	return value as ReviewSet;
}
