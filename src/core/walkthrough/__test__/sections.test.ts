import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseWalkthrough } from "../parse";
import { changes, pageChange, sections } from "../sections";

const fixture = readFileSync(
	join(__dirname, "fixtures", "2-feat-team-artifacts.md"),
	"utf8",
);
const walkthrough = parseWalkthrough(fixture);
const baseline = sections(walkthrough);

function flags(edit: (text: string) => string) {
	return changes(baseline, sections(parseWalkthrough(edit(fixture))));
}

describe("changes", () => {
	it("flags nothing for an unchanged walkthrough", () => {
		expect(flags((t) => t)).toEqual({});
	});

	it("flags an edited decision as changed", () => {
		expect(flags((t) => t.replace("Previously 2.", "Previously 1."))).toEqual({
			"D1.3": "changed",
		});
	});

	it("flags an added decision as new, and a removed one not at all", () => {
		const added = `#### D4.2: Added

- Anchors: \`skills/set-up/template.md\`
- Tests: none
- Why: because.
- Alternatives: none considered

### Weak spots

None.`;
		const text = fixture.replace(
			/(#### D4\.1[\s\S]*?)### Weak spots\n\nNone\./,
			`$1${added}`,
		);
		expect(flags(() => text)).toEqual({ "D4.2": "new" });
		expect(
			changes(
				sections(parseWalkthrough(text)),
				sections(parseWalkthrough(fixture)),
			),
		).toEqual({});
	});

	it("flags a stop-diagram edit on the stop", () => {
		expect(flags((t) => t.replace("flowchart LR", "flowchart TD"))).toEqual({
			"stop-3": "changed",
		});
	});

	it("flags an overview-diagram edit on the summary", () => {
		expect(
			flags((t) => t.replace("-. workflow .->", "-. template .->")),
		).toEqual({ summary: "changed" });
	});

	it("ignores header changes", () => {
		expect(
			flags((t) =>
				t
					.replace("- Version: 2.0", "- Version: 2.1")
					.replace("`48a8ec9`", "`1234567`"),
			),
		).toEqual({});
	});
});

describe("pageChange", () => {
	it("is undefined with no changes", () => {
		expect(pageChange(walkthrough, {}, 0)).toBeUndefined();
		expect(pageChange(walkthrough, {}, 3)).toBeUndefined();
	});

	it("is new when the stop's own block is new, even with other sections changed", () => {
		expect(
			pageChange(walkthrough, { "stop-2": "new", "D2.1": "changed" }, 2),
		).toBe("new");
	});

	it("is changed when a new decision is on a page whose own block isn't new", () => {
		expect(pageChange(walkthrough, { "D2.1": "new" }, 2)).toBe("changed");
		expect(pageChange(walkthrough, { "stop-2": "changed" }, 2)).toBe("changed");
	});

	it("counts weak spots on their stop and nothing from other pages", () => {
		expect(pageChange(walkthrough, { "W3.1": "changed" }, 3)).toBe("changed");
		expect(pageChange(walkthrough, { "W3.1": "changed" }, 2)).toBeUndefined();
		expect(pageChange(walkthrough, { "W3.1": "changed" }, 0)).toBeUndefined();
	});

	it("covers manual tests, skip and cross-cutting decisions on the summary", () => {
		for (const key of ["manual-tests", "skip", "D0.1"])
			expect(pageChange(walkthrough, { [key]: "new" }, 0)).toBe("changed");
		expect(pageChange(walkthrough, { summary: "new" }, 0)).toBe("new");
		expect(pageChange(walkthrough, { "D0.1": "changed" }, 1)).toBeUndefined();
	});
});
