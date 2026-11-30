import type { Excerpt, Selection } from "./model";
import { lineRange } from "./selection";

const CONTEXT = 3;

/** `lines` are the whole document's; the excerpt adds 3 context lines either side, clipped to the document. */
export function excerpt(lines: string[], selection: Selection): Excerpt {
	const range = lineRange(selection);
	const start = Math.max(1, range.start - CONTEXT);
	const end = Math.min(lines.length, range.end + CONTEXT);
	return { start, lines: lines.slice(start - 1, end) };
}
