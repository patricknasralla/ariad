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

/** A line comment not yet emitted. `file` is repo-relative; `old` is the `Base` side. */
export interface Draft {
	id: number;
	file: string;
	side: Side;
	selection: Selection;
	body: string;
}

export interface DraftSet {
	general: string;
	comments: Draft[];
}
