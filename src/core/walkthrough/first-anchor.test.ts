import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { firstAnchor } from "./first-anchor";
import { parseWalkthrough } from "./parse";

const walkthrough = parseWalkthrough(
	readFileSync(join(__dirname, "fixtures", "2-feat-team-artifacts.md"), "utf8"),
);

describe("firstAnchor", () => {
	it("uses the first cross-cutting decision on the summary", () => {
		expect(firstAnchor(walkthrough, 0)).toBe(
			"skills/to-tasks/SKILL.md#1. Gather context",
		);
	});

	it("leaves the summary alone without cross-cutting decisions, even if stops have anchors", () => {
		expect(firstAnchor({ ...walkthrough, decisions: [] }, 0)).toBeUndefined();
	});

	it("uses stop N's first anchor on page N", () => {
		expect(firstAnchor(walkthrough, 2)).toBe(
			"skills/to-spec/SKILL.md#1. Explore",
		);
	});
});
