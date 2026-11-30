import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseWalkthrough, WalkthroughParseError } from "./parse";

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
		expect(w.stops[0].tests).toEqual([]);
		expect(w.stops[0].weakSpots).toEqual([]);
		expect(w.stops[0].diagram).toBeUndefined();
		// Markdown-heading symbols contain spaces and dots.
		expect(w.stops[0].anchors[1]).toBe(
			"skills/walkthrough/SKILL.md#2. Write the walkthrough",
		);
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
		rejects(text, lineOf(fixture, "## Summary") + 1, /mermaid/);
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
		const text = fixture.replace(
			"- Anchors: `skills/set-up/template.md`, `skills/set-up/SKILL.md#3. Ask the questions`",
			"- Anchors: skills/set-up/template.md",
		);
		rejects(
			text,
			lineOf(fixture, "- Anchors: `skills/set-up/template.md`, "),
			/comma-separated backticked/,
		);
	});
});
