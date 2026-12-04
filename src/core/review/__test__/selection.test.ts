import { describe, expect, test } from "vitest";
import { type Span, selectionOf, spanOf } from "../selection";

// Lines of length 10, except line 2, which is empty.
const lineLength = (line: number) => (line === 2 ? 0 : 10);
const span = (sl: number, sc: number, el: number, ec: number): Span => ({
	start: { line: sl, character: sc },
	end: { line: el, character: ec },
});

describe("selectionOf", () => {
	test("an empty span anywhere on a line is that line", () => {
		expect(selectionOf(span(4, 6, 4, 6), lineLength)).toEqual({
			kind: "line",
			line: 5,
		});
	});

	test("a span ending at column 0 of the next line covers whole lines", () => {
		expect(selectionOf(span(3, 0, 5, 0), lineLength)).toEqual({
			kind: "lines",
			start: 4,
			end: 5,
		});
		// Selecting just an empty line.
		expect(selectionOf(span(2, 0, 3, 0), lineLength)).toEqual({
			kind: "line",
			line: 3,
		});
	});

	test("a span from a line start to a line end covers whole lines", () => {
		expect(selectionOf(span(3, 0, 4, 10), lineLength)).toEqual({
			kind: "lines",
			start: 4,
			end: 5,
		});
	});

	test("a partial span is chars, with an inclusive 1-based end column", () => {
		expect(selectionOf(span(3, 2, 4, 5), lineLength)).toEqual({
			kind: "chars",
			start: { line: 4, col: 3 },
			end: { line: 5, col: 5 },
		});
	});

	test("a span from mid-line to column 0 of a later line ends at the previous line's end", () => {
		expect(selectionOf(span(3, 2, 5, 0), lineLength)).toEqual({
			kind: "chars",
			start: { line: 4, col: 3 },
			end: { line: 5, col: 10 },
		});
	});

	test("a partial span ending after an empty line never ends at column 0", () => {
		expect(selectionOf(span(1, 2, 3, 0), lineLength)).toEqual({
			kind: "chars",
			start: { line: 2, col: 3 },
			end: { line: 3, col: 1 },
		});
	});
});

test("spanOf inverts chars", () => {
	const chars = span(3, 2, 4, 5);
	expect(spanOf(selectionOf(chars, lineLength))).toEqual(chars);
});
