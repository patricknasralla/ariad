import { WalkthroughLines, WalkthroughParseError } from "./lines";
import type { Context, Stop, Walkthrough } from "./model";

export { WalkthroughParseError };

const CONTEXTS: readonly Context[] = ["full", "compacted", "fresh", "overview"];

/** Follows code-skills `skills/walkthrough/format.md`; throws on any departure from it. */
export function parseWalkthrough(text: string): Walkthrough {
	const lines = new WalkthroughLines(text);

	const heading = lines.match(
		/^# Walkthrough ([^:]+?)(?:: (.+))?$/,
		"`# Walkthrough <id>: <title>`",
	);
	lines.blank();
	const id = lines.backticked(lines.field("Id"), "Id");
	const base = lines.backticked(lines.field("Base"), "Base");
	const contextLine = lines.index;
	const context = lines.field("Context");
	if (!isContext(context))
		throw new WalkthroughParseError(
			contextLine,
			`Context must be one of ${CONTEXTS.join(", ")}`,
		);

	lines.section("## Summary");
	const summaryStart = lines.index;
	const prose: string[] = [];
	while (lines.peek() !== "```mermaid") {
		if (lines.done())
			throw new WalkthroughParseError(
				summaryStart,
				"Summary needs a ```mermaid diagram",
			);
		prose.push(lines.next());
	}
	const summary = prose.join("\n").trim();
	if (!summary)
		throw new WalkthroughParseError(summaryStart, "Summary prose is empty");
	const diagram = lines.mermaid();

	lines.section("### Cross-cutting decisions");
	const decisions = lines.orNone(() => lines.decisions(0));

	lines.section("## Skip");
	const skip = lines.orNone(() => lines.skipEntries());

	const stops: Stop[] = [];
	lines.blank();
	while (!lines.done()) stops.push(lines.stop(stops.length + 1));

	for (const node of lines.nodes)
		if (node.stop < 1 || node.stop > stops.length)
			throw new WalkthroughParseError(
				node.line,
				`diagram node [${node.stop}] is not a stop (1-${stops.length})`,
			);

	return {
		headingId: heading[1],
		title: heading[2],
		id,
		base,
		context,
		mode: context === "overview" ? "pr" : "task",
		summary,
		diagram,
		decisions,
		skip,
		stops,
	};
}

function isContext(value: string): value is Context {
	return (CONTEXTS as readonly string[]).includes(value);
}
