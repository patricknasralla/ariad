import { describe, expect, it } from "vitest";
import { rankWalkthroughs } from "../discovery";

describe("rankWalkthroughs", () => {
	it("finds the branch's PR walkthrough", () => {
		const { prs } = rankWalkthroughs(
			"feat-x",
			["7-feat-x.md", "8-feat-y.md"],
			[],
		);
		expect(prs).toEqual(["docs/walkthroughs/7-feat-x.md"]);
	});

	it("ignores PR files for a branch whose name ends with the current one", () => {
		const { prs } = rankWalkthroughs("x", ["3-feat-x.md", "4-x.md"], []);
		expect(prs).toEqual(["docs/walkthroughs/4-x.md"]);
	});

	it("matches a branch name that itself starts with digits", () => {
		const { prs } = rankWalkthroughs(
			"12-fix",
			["7-12-fix.md", "12-fix.md"],
			[],
		);
		expect(prs).toEqual(["docs/walkthroughs/7-12-fix.md"]);
	});

	it("treats regex characters in the branch name literally", () => {
		const { prs } = rankWalkthroughs("fix.a", ["1-fixxa.md", "2-fix.a.md"], []);
		expect(prs).toEqual(["docs/walkthroughs/2-fix.a.md"]);
	});

	it("rejects files without a numeric PR id or .md extension", () => {
		const { prs } = rankWalkthroughs("x", ["a-x.md", "-x.md", "1-x.txt"], []);
		expect(prs).toEqual([]);
	});

	it("sorts task walkthroughs by name and keeps only .md", () => {
		const { tasks } = rankWalkthroughs(
			"b",
			[],
			["02-b.md", "01-a.md", "notes.txt"],
		);
		expect(tasks).toEqual([
			".agent-temp/b/walkthroughs/01-a.md",
			".agent-temp/b/walkthroughs/02-b.md",
		]);
	});
});
