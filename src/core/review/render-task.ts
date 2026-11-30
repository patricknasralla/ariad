import { lineRange } from "./selection";
import type { Anchor, ReviewComment, ReviewSet, Selection } from "./model";

/** The task `.md` for `/respond`, in reviewy's layout. */
export function renderTask(set: ReviewSet, preamble: string): string {
	const { walkthrough, base } = set;
	let out = `# Review comments\n\n${preamble.trim()}\n\nBase commit: \`${base.commit.slice(0, 8)}\` (walkthrough base)\nWalkthrough: \`${walkthrough.id}\` (${walkthrough.path})\n`;
	const general = set.comments.find((c) => !c.anchor);
	if (general?.body.trim())
		out += `\n## General\n\n${general.body.trimEnd()}\n`;
	const anchored = set.comments.filter(isAnchored).sort(byPosition);
	let file: string | undefined;
	for (const c of anchored) {
		if (c.anchor.file !== file) {
			file = c.anchor.file;
			out += `\n## ${file}\n`;
		}
		out += renderComment(c, c.anchor);
	}
	return out;
}

type AnchoredComment = ReviewComment & { anchor: Anchor };

function isAnchored(c: ReviewComment): c is AnchoredComment {
	return c.anchor !== null;
}

/** By file (code-point order, like reviewy's path sort), then start line, then id. */
function byPosition(a: AnchoredComment, b: AnchoredComment): number {
	if (a.anchor.file !== b.anchor.file)
		return a.anchor.file < b.anchor.file ? -1 : 1;
	const lines =
		lineRange(a.anchor.selection).start - lineRange(b.anchor.selection).start;
	return lines !== 0 ? lines : a.id - b.id;
}

function renderComment(c: ReviewComment, anchor: Anchor): string {
	const side = anchor.side === "old" ? " (old: base commit version)" : "";
	let out = `\n### #${c.id} - ${describe(anchor.selection)}${side}\n\n`;
	const { start, lines } = c.excerpt;
	const selected = lineRange(anchor.selection);
	const backticks = fence(lines.join("\n"));
	const width = String(start + lines.length - 1).length;
	out += `${backticks}${c.language ?? ""}\n`;
	lines.forEach((text, i) => {
		const n = start + i;
		const mark = n >= selected.start && n <= selected.end ? ">" : " ";
		out += `${mark} ${String(n).padStart(width)} | ${text}\n`;
	});
	return `${out}${backticks}\n\n${c.body.trimEnd()}\n`;
}

function describe(selection: Selection): string {
	switch (selection.kind) {
		case "line":
			return `line ${selection.line}`;
		case "lines":
			return `lines ${selection.start}-${selection.end}`;
		case "chars": {
			const { start, end } = selection;
			return `line ${start.line} col ${start.col} - line ${end.line} col ${end.col}`;
		}
	}
}

/** A backtick fence longer than any backtick run in `text` (at least 3). */
export function fence(text: string): string {
	const longest = Math.max(0, ...text.split(/[^`]+/).map((run) => run.length));
	return "`".repeat(Math.max(longest + 1, 3));
}
