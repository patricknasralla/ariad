/** 1-based, inclusive. */
export interface LineRange {
	start: number;
	end: number;
}

/** Commentable lines per side: old is `Base`, new is the working tree. */
export interface HunkRanges {
	old: LineRange[];
	new: LineRange[];
}

// Content lines start with ' ', '+', '-' or '\', so only real headers start with "@@ -".
const HEADER = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;

/** Each hunk's line range on both sides of a unified diff, context lines included. */
export function hunkRanges(diff: string): HunkRanges {
	const ranges: HunkRanges = { old: [], new: [] };
	for (const line of diff.split("\n")) {
		const match = HEADER.exec(line);
		if (!match) continue;
		const [, oldStart, oldCount, newStart, newCount] = match;
		push(ranges.old, Number(oldStart), Number(oldCount ?? 1));
		push(ranges.new, Number(newStart), Number(newCount ?? 1));
	}
	return ranges;
}

/** A file absent at `Base` (including an untracked one, whose diff is empty) is one hunk. */
export function newFileRanges(lineCount: number): HunkRanges {
	return { old: [], new: [{ start: 1, end: lineCount }] };
}

// A zero count (one side of a pure addition or deletion) has no lines on that side.
function push(ranges: LineRange[], start: number, count: number) {
	if (count > 0) ranges.push({ start, end: start + count - 1 });
}
