import type { Selection } from "./model";

interface SpanPosition {
	line: number;
	character: number;
}

/** 0-based with an exclusive end, like a VS Code `Range`. */
export interface Span {
	start: SpanPosition;
	end: SpanPosition;
}

/**
 * An empty span, or one from a line start to a line end (or to column 0 of a later line),
 * gives `line`/`lines`; anything else gives `chars`.
 */
export function selectionOf(
	span: Span,
	lineLength: (line: number) => number,
): Selection {
	const { start } = span;
	let { end } = span;
	// Selecting whole lines ends at column 0 of the next line.
	if (end.character === 0 && end.line > start.line)
		end = { line: end.line - 1, character: lineLength(end.line - 1) };
	const empty = start.line === end.line && start.character === end.character;
	if (empty || (start.character === 0 && end.character >= lineLength(end.line)))
		return start.line === end.line
			? { kind: "line", line: start.line + 1 }
			: { kind: "lines", start: start.line + 1, end: end.line + 1 };
	return {
		kind: "chars",
		start: { line: start.line + 1, col: start.character + 1 },
		// Ending on an empty line leaves no char to end on; col 1 covers its line break.
		end: { line: end.line + 1, col: Math.max(end.character, 1) },
	};
}

/** The span a thread is rebuilt on. `lines` ends past the last line's end, which editors clamp. */
export function spanOf(selection: Selection): Span {
	switch (selection.kind) {
		case "line": {
			const at = { line: selection.line - 1, character: 0 };
			return { start: at, end: at };
		}
		case "lines":
			return {
				start: { line: selection.start - 1, character: 0 },
				end: { line: selection.end - 1, character: Number.MAX_SAFE_INTEGER },
			};
		case "chars":
			return {
				start: {
					line: selection.start.line - 1,
					character: selection.start.col - 1,
				},
				end: { line: selection.end.line - 1, character: selection.end.col },
			};
	}
}

/** 1-based inclusive line numbers the selection touches. */
export function lineRange(selection: Selection): {
	start: number;
	end: number;
} {
	switch (selection.kind) {
		case "line":
			return { start: selection.line, end: selection.line };
		case "lines":
			return selection;
		case "chars":
			return { start: selection.start.line, end: selection.end.line };
	}
}
