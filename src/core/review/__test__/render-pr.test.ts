import { expect, test } from "vitest";
import { sampleReview } from "./fixtures/sample-review";
import { renderPr } from "../render-pr";

test("renderPr: header, then the task render's sections", () => {
	expect(
		renderPr(
			sampleReview(),
			"Team artifacts",
			"9a8b7c6d5e4f30211203f4e5d6c7b8a9f0e1d2c3",
		),
	).toMatchSnapshot();
});
