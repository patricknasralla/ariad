import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseWalkthrough, WalkthroughParseError } from "../parse";

const fixture = readFileSync(
	join(__dirname, "fixtures", "2-feat-team-artifacts.md"),
	"utf8",
);

function lineOf(text: string, needle: string): number {
	return text.slice(0, text.indexOf(needle)).split("\n").length;
}

function rejects(text: string, line: number, message: RegExp): void {
	let error: unknown;
	try {
		parseWalkthrough(text);
	} catch (e) {
		error = e;
	}
	expect(error).toBeInstanceOf(WalkthroughParseError);
	expect((error as WalkthroughParseError).line).toBe(line);
	expect((error as WalkthroughParseError).message).toMatch(message);
}

describe("parseWalkthrough", () => {
	it("accepts the code-skills PR walkthrough", () => {
		const w = parseWalkthrough(fixture);
		expect(w).toMatchObject({
			headingId: "2",
			title: "Team artifacts",
			version: "2.0",
			id: "2",
			base: "48a8ec9",
			context: "overview",
			mode: "pr",
		});
		expect(w.diagram.nodes[1]).toEqual({
			stop: 3,
			anchor: "skills/to-pr/SKILL.md",
		});
		expect(w.decisions.map((d) => d.id)).toEqual(["D0.1"]);
		expect(w.skip[2]).toEqual({
			path: "spec.md (removed)",
			why: "moved into `docs/spec.md`.",
		});
		expect(w.stops.map((s) => s.number)).toEqual([1, 2, 3, 4]);
		expect(w.summary).toContain("works its review loop.\n\nThe walkthrough");
		expect(w.manualTests).toMatch(
			/^Install[\s\S]*```sh\nclaude plugin install \.\/\n```[\s\S]*\n2\. Run `\/to-pr`.*\.$/,
		);
		expect(w.decisions[0].tests).toEqual([]);
		expect(w.stops[0].decisions[2].tests).toEqual([
			"skills/walkthrough/format.md#Verify",
		]);
		expect(w.stops[0].weakSpots).toEqual([]);
		expect(w.stops[0].diagram).toBeUndefined();
		expect(w.stops[0].narrative).toMatch(/alone\.[\s\S]*\n\nThe pass cap/);
		expect(w.stops[2].diagram?.nodes).toHaveLength(2);
		// Markdown-heading symbols contain spaces and dots.
		expect(w.stops[1].anchor).toBe("skills/to-spec/SKILL.md#1. Explore");
		expect(w.stops[2].weakSpots[1].id).toBe("W3.2");
	});

	it("derives task mode from any non-overview Context", () => {
		const text = fixture.replace("Context: overview", "Context: fresh");
		expect(parseWalkthrough(text).mode).toBe("task");
	});

	it("keeps Departure optional and parses it when present", () => {
		const text = fixture.replace(
			"- Alternatives: a shared `skills/_shared/context.md`.",
			"- Alternatives: a shared `skills/_shared/context.md`.\n- Departure: spec said X.",
		);
		const w = parseWalkthrough(text);
		expect(w.decisions[0].departure).toBe("spec said X.");
		expect(w.stops[0].decisions[0].departure).toBeUndefined();
	});

	it("rejects a missing header field", () => {
		const text = fixture.replace("- Base: `48a8ec9`\n", "");
		rejects(text, lineOf(fixture, "- Base:"), /`- Base:`/);
	});

	it("rejects an unknown Context", () => {
		const text = fixture.replace("Context: overview", "Context: partial");
		rejects(text, lineOf(fixture, "- Context:"), /Context must be one of/);
	});

	it("rejects a summary without a Mermaid block", () => {
		const text = fixture.replace(/```mermaid\nflowchart TD[\s\S]*?```\n/, "");
		rejects(
			text,
			lineOf(text, "### Cross-cutting"),
			/heading; expected ```mermaid/,
		);
	});

	it("rejects non-sequential stops", () => {
		const text = fixture.replace("## Stop 3:", "## Stop 5:");
		rejects(text, lineOf(fixture, "## Stop 3:"), /## Stop 3: <title>/);
	});

	it("rejects an empty section without `None.`", () => {
		const needle = "### Weak spots\n\nNone.\n\n## Stop 2";
		const text = fixture.replace(needle, "### Weak spots\n\n## Stop 2");
		rejects(text, lineOf(fixture, needle) + 2, /`None.`/);
	});

	it("rejects a node label without the [N] prefix", () => {
		const text = fixture.replace(
			'n4["[4] skills/set-up/template.md"]',
			'n4["skills/set-up/template.md"]',
		);
		rejects(text, lineOf(fixture, 'n4["[4]'), /needs a `\[<stop>\] <anchor>`/);
	});

	it("rejects a node label whose stop is out of range", () => {
		const text = fixture.replace(
			'n4["[4] skills/set-up/template.md"]',
			'n4["[5] skills/set-up/template.md"]',
		);
		rejects(text, lineOf(fixture, 'n4["[4]'), /\[5\] is not a stop \(1-4\)/);
	});

	it("rejects a decision id from another stop, but not out-of-order ids", () => {
		const swapped = fixture.replace("#### D3.1:", "#### D3.9:");
		expect(parseWalkthrough(swapped).stops[2].decisions[0].id).toBe("D3.9");
		const wrong = fixture.replace("#### D3.1:", "#### D2.1:");
		rejects(wrong, lineOf(fixture, "#### D3.1:"), /`#### D3.<n>: <title>`/);
	});

	it("rejects a blank line inside a field list", () => {
		const needle = "- Why: every skill";
		const text = fixture.replace(needle, `\n${needle}`);
		rejects(text, lineOf(fixture, needle), /`- Why:`/);
	});

	it("rejects diagram node shapes other than quoted brackets", () => {
		const text = fixture.replace(
			'n4["[4] skills/set-up/template.md"]',
			"n4(skills/set-up/template.md)",
		);
		rejects(text, lineOf(fixture, 'n4["[4]'), /must use `id\["\[<stop>\]/);
	});

	it("rejects anchors that aren't backticked", () => {
		const needle = "- Anchors: `skills/walkthrough/format.md#Verify`, ";
		const text = fixture.replace(needle, "- Anchors: skills/x.md, ");
		rejects(text, lineOf(fixture, needle), /comma-separated backticked/);
	});

	it("rejects decision Tests that are neither anchors nor `none`", () => {
		const needle = "- Tests: `skills/walkthrough/format.md#Verify`";
		const text = fixture.replace(needle, "- Tests: None");
		rejects(text, lineOf(fixture, needle), /comma-separated backticked/);
	});
});

describe("schema version", () => {
	const version = "- Version: 2.0";

	it("parses any 2.x minor", () => {
		const text = fixture.replace(version, "- Version: 2.7");
		expect(parseWalkthrough(text).version).toBe("2.7");
	});

	it("treats a missing Version as 1.0 and asks to regenerate, before other header errors", () => {
		const text = fixture.replace(`${version}\n`, "").replace("- Id:", "- Ix:");
		rejects(
			text,
			lineOf(fixture, version),
			/^schema 1\.0 is no longer supported; regenerate with \/walkthrough$/,
		);
	});

	it("asks to regenerate an older major", () => {
		const text = fixture.replace(version, "- Version: 1.0");
		rejects(text, lineOf(fixture, version), /schema 1\.0 .*regenerate/);
	});

	it("asks to update Ariad for a newer major", () => {
		const text = fixture.replace(version, "- Version: 3.0");
		rejects(
			text,
			lineOf(fixture, version),
			/^schema 3\.0 is newer than this Ariad; update Ariad$/,
		);
	});

	it.each(["2", "v2.0", "2.0.1"])("rejects malformed %s", (value) => {
		const text = fixture.replace(version, `- Version: ${value}`);
		rejects(text, lineOf(fixture, version), /`- Version: <major>.<minor>`/);
	});
});

describe("narratives", () => {
	const narrative = "The pass cap goes up to 3";

	it.each([
		["a list line", "- a list", /list/],
		["a numbered list line", "1. a list", /list/],
		["a heading", "#### Aside", /heading/],
		["a non-mermaid fence", "```ts", /fence/],
	])("rejects %s in a stop narrative", (_, line, message) => {
		const text = fixture.replace(narrative, `${line}\n${narrative}`);
		rejects(text, lineOf(fixture, narrative), message);
	});

	it("rejects a list line in the summary", () => {
		const needle = "The walkthrough format and verifier";
		const text = fixture.replace(needle, `* item\n${needle}`);
		rejects(text, lineOf(fixture, needle), /Summary can't contain a list/);
	});

	it("rejects an empty stop narrative", () => {
		const text = fixture.replace(
			/(- Anchor: `skills\/set-up\/template.md`\n\n)[^\n]+\n\n/,
			"$1",
		);
		rejects(
			text,
			lineOf(fixture, "- Anchor: `skills/set-up/template.md`") + 2,
			/Stop narrative is empty/,
		);
	});
});

describe("manual tests", () => {
	const body = /(### Manual tests\n\n)[\s\S]*?\n\n(## Skip)/;

	it("parses `None.` as undefined", () => {
		const text = fixture.replace(body, "$1None.\n\n$2");
		expect(parseWalkthrough(text).manualTests).toBeUndefined();
	});

	it("rejects an empty body", () => {
		const text = fixture.replace(body, "$1$2");
		rejects(text, lineOf(text, "## Skip"), /content or `None.`/);
	});

	it("rejects a body that never reaches `## Skip`", () => {
		const text = fixture.slice(0, fixture.indexOf("## Skip"));
		rejects(
			text,
			lineOf(fixture, "Install the plugin"),
			/must end at `## Skip`/,
		);
	});
});
