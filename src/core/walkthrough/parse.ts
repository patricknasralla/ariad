import { WalkthroughLines, WalkthroughParseError } from "./lines";
import type { Context, Stop, Walkthrough } from "./model";

export { WalkthroughParseError };

/** The schema major this parser reads; any minor of it is accepted. */
export const SCHEMA_MAJOR = 2;
const CONTEXTS: readonly Context[] = ["full", "compacted", "fresh", "overview"];

/** Follows `plugin/skills/walkthrough/format.md`; throws on any departure from it. */
export function parseWalkthrough(text: string): Walkthrough {
	const lines = new WalkthroughLines(text);

	const heading = lines.match(
		/^# Walkthrough ([^:]+?)(?:: (.+))?$/,
		"`# Walkthrough <id>: <title>`",
	);
	lines.blank();
	const version = parseVersion(lines);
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
	const summary = lines.narrative(
		"Summary",
		(l) => l === "```mermaid",
		"```mermaid",
	);
	const diagram = lines.mermaid();

	lines.section("### Cross-cutting decisions");
	const decisions = lines.orNone(() => lines.decisions(0));

	lines.section("### Manual tests");
	const manualTests = lines.manualTests();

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
		version,
		id,
		base,
		context,
		mode: context === "overview" ? "pr" : "task",
		summary,
		diagram,
		decisions,
		manualTests,
		skip,
		stops,
	};
}

/** Reads `- Version: <major>.<minor>` and refuses any major but `SCHEMA_MAJOR`; a missing bullet is 1.0. */
function parseVersion(lines: WalkthroughLines): string {
	const line = lines.index;
	const [, major, minor] = lines.peek()?.startsWith("- Version:")
		? lines.line(/^- Version: (\d+)\.(\d+)$/, "`- Version: <major>.<minor>`")
		: ["", "1", "0"];
	const version = `${major}.${minor}`;
	if (Number(major) < SCHEMA_MAJOR)
		lines.fail(
			`schema ${version} is no longer supported; regenerate with /walkthrough`,
			line,
		);
	if (Number(major) > SCHEMA_MAJOR)
		lines.fail(
			`schema ${version} is newer than this Ariad; update Ariad`,
			line,
		);
	return version;
}

function isContext(value: string): value is Context {
	return (CONTEXTS as readonly string[]).includes(value);
}
