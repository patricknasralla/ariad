import { buildReview } from "../../build";
import type { Draft, ReviewSet } from "../../model";

const lines = (n: number) =>
	Array.from({ length: n }, (_, i) => `line ${i + 1} text`);

/** Two new-side comments in `src/foo.ts` (out of line order), one old-side comment in `src/bar.py`, and a general comment. */
export function sampleReview(): ReviewSet {
	const chars: Draft = {
		id: 4,
		file: "src/foo.ts",
		side: "new",
		selection: {
			kind: "chars",
			start: { line: 8, col: 6 },
			end: { line: 9, col: 3 },
		},
		body: "```ts\n8 text\nlin\n```\nWhy?",
	};
	const line: Draft = {
		id: 7,
		file: "src/foo.ts",
		side: "new",
		selection: { kind: "line", line: 2 },
		body: "Rename this.\n",
	};
	const old: Draft = {
		id: 9,
		file: "src/bar.py",
		side: "old",
		selection: { kind: "lines", start: 4, end: 5 },
		body: "Was this removed on purpose?",
	};
	return buildReview(
		{
			walkthrough: {
				id: "07-task-mode-comments",
				path: ".agent-temp/feat-x/walkthroughs/07-task-mode-comments.md",
			},
			base: { commit: "3f2c9e1a77b0c4d5e6f708192a3b4c5d6e7f8091" },
		},
		"Overall.\n",
		[
			{ draft: chars, language: "typescript", lines: lines(12) },
			{ draft: line, language: "typescript", lines: lines(12) },
			{ draft: old, language: "python", lines: lines(5) },
		],
	);
}
