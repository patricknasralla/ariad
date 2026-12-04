import { describe, expect, test } from "vitest";
import { excerpt } from "../excerpt";

describe("excerpt", () => {
	const lines = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"];

	test("adds 3 context lines either side", () => {
		expect(excerpt(lines, { kind: "line", line: 5 })).toEqual({
			start: 2,
			lines: ["b", "c", "d", "e", "f", "g", "h"],
		});
	});

	test("clips the context at both document ends", () => {
		expect(excerpt(lines, { kind: "lines", start: 2, end: 9 })).toEqual({
			start: 1,
			lines,
		});
	});
});
