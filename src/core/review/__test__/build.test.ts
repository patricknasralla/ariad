import { describe, expect, test } from "vitest";
import { buildReview } from "../build";
import { parseReviewSet } from "../model";
import { sampleReview } from "./fixtures/sample-review";

describe("buildReview", () => {
	test("renumbers from 1 with the general comment last", () => {
		expect(JSON.stringify(sampleReview(), null, 2)).toMatchSnapshot();
	});

	test("leaves out a blank general comment", () => {
		const header = {
			walkthrough: { id: "x", path: "x.md" },
			base: { commit: "abc" },
		};
		expect(buildReview(header, " \n", [])).toMatchObject({
			next_id: 1,
			comments: [],
		});
	});
});

describe("parseReviewSet", () => {
	test("rejects another version", () => {
		expect(() => parseReviewSet('{"version": 2, "comments": []}')).toThrow(
			"not a version 1 review file",
		);
	});
});
