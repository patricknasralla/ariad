import { describe, expect, test } from "vitest";
import { merge } from "../merge";
import type { DraftSet } from "../model";
import { sampleReview } from "./fixtures/sample-review";

const current: DraftSet = {
	general: "Current.",
	comments: [
		{
			id: 5,
			file: "src/foo.ts",
			side: "new",
			selection: { kind: "line", line: 2 },
			body: "Another on the same line.",
		},
	],
	copiedSinceEdit: false,
};

describe("merge", () => {
	test("appends restored comments with ids after the current ones", () => {
		const merged = merge(current, sampleReview());
		expect(merged.comments.map((c) => [c.id, c.file, c.body])).toEqual([
			[5, "src/foo.ts", "Another on the same line."],
			[6, "src/foo.ts", "```ts\n8 text\nlin\n```\nWhy?"],
			[7, "src/foo.ts", "Rename this.\n"],
			[8, "src/bar.py", "Was this removed on purpose?"],
		]);
		// Drafts carry only the anchor, not the excerpt or language.
		expect(merged.comments[3]).toEqual({
			id: 8,
			file: "src/bar.py",
			side: "old",
			selection: { kind: "lines", start: 4, end: 5 },
			body: "Was this removed on purpose?",
		});
	});

	test("puts the restored general comment first", () => {
		expect(merge(current, sampleReview()).general).toBe("Overall.\n\nCurrent.");
	});

	test("drops a blank side instead of joining it", () => {
		expect(merge({ ...current, general: "  " }, sampleReview()).general).toBe(
			"Overall.",
		);
		const restored = sampleReview();
		restored.comments = restored.comments.filter((c) => c.anchor);
		expect(merge(current, restored).general).toBe("Current.");
	});
});
