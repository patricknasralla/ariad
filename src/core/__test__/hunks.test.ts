import { describe, expect, test } from "vitest";
import { hunkRanges, newFileRanges } from "../hunks";

const diff = (...hunks: string[]) =>
	[
		"diff --git a/f.ts b/f.ts",
		"index 1111111..2222222 100644",
		"--- a/f.ts",
		"+++ b/f.ts",
		...hunks,
	].join("\n");

describe("hunkRanges", () => {
	test("ranges cover context lines on both sides, per hunk", () => {
		const text = diff(
			"@@ -1,7 +1,8 @@ function f() {",
			" a",
			" b",
			" c",
			"-d",
			"+d2",
			"+d3",
			" e",
			" f",
			" g",
			"@@ -40,6 +41,6 @@",
			" x",
		);
		expect(hunkRanges(text)).toEqual({
			old: [
				{ start: 1, end: 7 },
				{ start: 40, end: 45 },
			],
			new: [
				{ start: 1, end: 8 },
				{ start: 41, end: 46 },
			],
		});
	});

	test("an omitted count is one line", () => {
		expect(hunkRanges(diff("@@ -3 +3 @@", "-a", "+b"))).toEqual({
			old: [{ start: 3, end: 3 }],
			new: [{ start: 3, end: 3 }],
		});
	});

	test("a deleted file has only old lines; an added file only new", () => {
		expect(hunkRanges(diff("@@ -1,3 +0,0 @@", "-a", "-b", "-c"))).toEqual({
			old: [{ start: 1, end: 3 }],
			new: [],
		});
		expect(hunkRanges(diff("@@ -0,0 +1,2 @@", "+a", "+b"))).toEqual({
			old: [],
			new: [{ start: 1, end: 2 }],
		});
	});

	test("content lines that look like headers are ignored", () => {
		const text = diff(
			"@@ -1,2 +1,2 @@",
			"-@@ -9,9 +9,9 @@",
			"+@@ -8 +8 @@",
			" z",
		);
		expect(hunkRanges(text)).toEqual({
			old: [{ start: 1, end: 2 }],
			new: [{ start: 1, end: 2 }],
		});
	});

	test("no hunks in an empty or binary diff", () => {
		expect(hunkRanges("")).toEqual({ old: [], new: [] });
		expect(hunkRanges("Binary files a/x.png and b/x.png differ")).toEqual({
			old: [],
			new: [],
		});
	});
});

test("a file absent at Base is one whole-file hunk on the new side", () => {
	expect(newFileRanges(5)).toEqual({ old: [], new: [{ start: 1, end: 5 }] });
});
