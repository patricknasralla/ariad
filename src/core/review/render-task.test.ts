import { describe, expect, test } from "vitest";
import { fence, renderTask } from "./render-task";
import { sampleReview } from "./fixtures/sample-review";

describe("renderTask", () => {
	test("general first, then files in order, comments by start line", () => {
		expect(renderTask(sampleReview(), "Preamble text.\n")).toMatchSnapshot();
	});

	test("omits General without a general comment", () => {
		const set = sampleReview();
		set.comments = set.comments.filter((c) => c.anchor);
		expect(renderTask(set, "P")).not.toContain("## General");
	});

	test("lengthens the fence past backticks in the excerpt", () => {
		const set = sampleReview();
		const [first] = set.comments;
		if (!first) throw new Error("sample has comments");
		first.excerpt.lines[0] = "const s = ```;";
		expect(renderTask(set, "P")).toContain("````typescript\n");
	});
});

describe("fence", () => {
	test("outgrows the longest backtick run", () => {
		expect(fence("a ``` b `` c")).toBe("````");
		expect(fence("`x`")).toBe("```");
	});
});
