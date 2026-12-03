import { readFileSync } from "node:fs";
// src/core/walkthrough/lines.ts
var WalkthroughParseError = class extends Error {
	line;
	constructor(line, message) {
		super(message);
		this.line = line;
		this.name = "WalkthroughParseError";
	}
};
/** A cursor over the lines; `index` is the 1-based number of the next line. */
var WalkthroughLines = class {
	lines;
	i = 0;
	/** Every diagram node seen, checked against the stop count at the end. */
	nodes = [];
	constructor(text) {
		this.lines = text.replace(/\r\n/g, "\n").split("\n");
	}
	get index() {
		return this.i + 1;
	}
	done() {
		return this.lines.slice(this.i).every((l) => l.trim() === "");
	}
	peek() {
		return this.lines[this.i];
	}
	next() {
		const line = this.lines[this.i];
		if (line === void 0) this.fail("unexpected end of file");
		this.i++;
		return line;
	}
	fail(message, line = this.index) {
		throw new WalkthroughParseError(Math.min(line, this.lines.length), message);
	}
	blank() {
		while (this.peek()?.trim() === "") this.i++;
	}
	/** Skips blank lines, then requires a line matching `pattern`. */
	match(pattern, expected) {
		this.blank();
		return this.line(pattern, expected);
	}
	/** Requires the next line, blank or not, to match `pattern`. */
	line(pattern, expected) {
		const line = this.index;
		const m = pattern.exec(this.next());
		if (!m) this.fail(`expected ${expected}`, line);
		return m;
	}
	section(heading) {
		this.match(new RegExp(`^${escapeRegex(heading)}$`), `\`${heading}\``);
	}
	/** List items are contiguous: no blank line before a field. */
	field(key) {
		return this.line(new RegExp(`^- ${escapeRegex(key)}: (.+)$`), `\`- ${key}:\``)[1];
	}
	backticked(value, key) {
		const m = /^`([^`]+)`$/.exec(value);
		if (!m) this.fail(`${key} must be one backticked value`, this.index - 1);
		return m[1];
	}
	anchors(key) {
		const value = this.field(key);
		if (!/^`[^`]+`(, `[^`]+`)*$/.test(value)) this.fail(`${key} must be comma-separated backticked anchors`, this.index - 1);
		return [...value.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
	}
	/** Parses `next` unless the section body is `None.`; requires at least one entry otherwise. */
	orNone(next) {
		this.blank();
		if (this.peek() === "None.") {
			this.i++;
			return [];
		}
		const items = next();
		if (items.length === 0) this.fail("expected entries or `None.`");
		return items;
	}
	atHeading(prefix) {
		this.blank();
		return this.peek()?.startsWith(prefix) ?? false;
	}
	entryHeading(kind, stop) {
		const [, n, title] = this.match(new RegExp(`^#### ${kind}${stop}\\.(\\d+): (.+)$`), `\`#### ${kind}${stop}.<n>: <title>\``);
		this.blank();
		return {
			id: `${kind}${stop}.${n}`,
			title
		};
	}
	decisions(stop) {
		const out = [];
		while (this.atHeading("#### ")) {
			const { id, title } = this.entryHeading("D", stop);
			const anchors = this.anchors("Anchors");
			const tests = this.optionalAnchors("Tests");
			const why = this.field("Why");
			const alternatives = this.field("Alternatives");
			const departure = this.peek()?.startsWith("- Departure: ") ? this.field("Departure") : void 0;
			out.push({
				id,
				title,
				anchors,
				tests,
				why,
				alternatives,
				departure
			});
		}
		return out;
	}
	weakSpots(stop) {
		const out = [];
		while (this.atHeading("#### ")) {
			const { id, title } = this.entryHeading("W", stop);
			const anchors = this.anchors("Anchors");
			const detail = this.field("Detail");
			out.push({
				id,
				title,
				anchors,
				detail
			});
		}
		return out;
	}
	skipEntries() {
		const out = [];
		while (this.peek()?.startsWith("- ")) {
			const [, path, why] = this.line(/^- `([^`]+)`: (.+)$/, "`` - `<path>`: <why> ``");
			out.push({
				path,
				why
			});
		}
		return out;
	}
	stop(number) {
		const [, title] = this.match(new RegExp(`^## Stop ${number}: (.+)$`), `\`## Stop ${number}: <title>\``);
		this.blank();
		const anchor = this.backticked(this.field("Anchor"), "Anchor");
		const narrative = this.narrative("Stop narrative", (l) => l === "```mermaid" || l === "### Decisions", "```mermaid or `### Decisions`");
		const diagram = this.peek() === "```mermaid" ? this.mermaid() : void 0;
		this.section("### Decisions");
		const decisions = this.orNone(() => this.decisions(number));
		this.section("### Weak spots");
		const weakSpots = this.orNone(() => this.weakSpots(number));
		this.blank();
		return {
			number,
			title,
			anchor,
			narrative,
			diagram,
			decisions,
			weakSpots
		};
	}
	/**
	* Plain paragraphs up to the line `end` accepts, trimmed and non-empty.
	* Refuses headings, fences and list lines, since narratives are paragraphs only.
	*/
	narrative(label, end, expected) {
		this.blank();
		const start = this.index;
		const prose = [];
		for (let line = this.peek() ?? ""; !end(line); line = this.peek() ?? "") {
			if (this.done()) this.fail(`${label} must end at ${expected}`, start);
			if (/^ {0,3}#{1,6}(\s|$)/.test(line)) this.fail(`${label} can't contain a heading; expected ${expected}`);
			if (/^ {0,3}(```|~~~)/.test(line)) this.fail(`${label} can't contain a fence other than \`\`\`mermaid`);
			if (/^\s*([-*+]|\d+\.)\s/.test(line)) this.fail(`${label} can't contain a list`);
			prose.push(this.next());
		}
		const text = prose.join("\n").trim();
		if (!text) this.fail(`${label} is empty`, start);
		return text;
	}
	/** Raw markdown up to `## Skip`; `undefined` for `None.`. */
	manualTests() {
		this.blank();
		if (this.peek() === "None.") {
			this.i++;
			return;
		}
		const start = this.index;
		const body = [];
		while (this.peek() !== "## Skip") {
			if (this.i >= this.lines.length) this.fail("Manual tests must end at `## Skip`", start);
			body.push(this.next());
		}
		const text = body.join("\n").trim();
		if (!text) this.fail("expected Manual tests content or `None.`", start);
		return text;
	}
	/** `- <key>: none` → `[]`; otherwise backticked anchors. */
	optionalAnchors(key) {
		if (this.peek() !== `- ${key}: none`) return this.anchors(key);
		this.i++;
		return [];
	}
	mermaid() {
		this.match(/^```mermaid$/, "```mermaid");
		const start = this.index;
		const body = [];
		while (this.peek() !== "```") {
			if (this.i >= this.lines.length) this.fail("unclosed ```mermaid block", start - 1);
			body.push(this.next());
		}
		this.i++;
		const nodes = [];
		body.forEach((text, offset) => {
			if (/[\w-]\s*(?:\[(?!")|[({])/.test(text.replace(/"[^"]*"/g, "\"\""))) this.fail("diagram nodes must use `id[\"[<stop>] <anchor>\"]`", start + offset);
			for (const [, label] of text.matchAll(/\["([^"]*)"\]/g)) {
				const m = /^\[(\d+)\] (.+)$/.exec(label);
				if (!m) this.fail(`diagram node "${label}" needs a \`[<stop>] <anchor>\` label`, start + offset);
				const stop = Number(m[1]);
				nodes.push({
					stop,
					anchor: m[2]
				});
				this.nodes.push({
					stop,
					line: start + offset
				});
			}
		});
		return {
			source: body.join("\n"),
			nodes
		};
	}
};
function escapeRegex(s) {
	return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
var CONTEXTS = [
	"full",
	"compacted",
	"fresh",
	"overview"
];
/** Follows `plugin/skills/walkthrough/format.md`; throws on any departure from it. */
function parseWalkthrough(text) {
	const lines = new WalkthroughLines(text);
	const heading = lines.match(/^# Walkthrough ([^:]+?)(?:: (.+))?$/, "`# Walkthrough <id>: <title>`");
	lines.blank();
	const version = parseVersion(lines);
	const id = lines.backticked(lines.field("Id"), "Id");
	const base = lines.backticked(lines.field("Base"), "Base");
	const contextLine = lines.index;
	const context = lines.field("Context");
	if (!isContext(context)) throw new WalkthroughParseError(contextLine, `Context must be one of ${CONTEXTS.join(", ")}`);
	lines.section("## Summary");
	const summary = lines.narrative("Summary", (l) => l === "```mermaid", "```mermaid");
	const diagram = lines.mermaid();
	lines.section("### Cross-cutting decisions");
	const decisions = lines.orNone(() => lines.decisions(0));
	lines.section("### Manual tests");
	const manualTests = lines.manualTests();
	lines.section("## Skip");
	const skip = lines.orNone(() => lines.skipEntries());
	const stops = [];
	lines.blank();
	while (!lines.done()) stops.push(lines.stop(stops.length + 1));
	for (const node of lines.nodes) if (node.stop < 1 || node.stop > stops.length) throw new WalkthroughParseError(node.line, `diagram node [${node.stop}] is not a stop (1-${stops.length})`);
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
		stops
	};
}
/** Reads `- Version: <major>.<minor>` and refuses any major but `SCHEMA_MAJOR`; a missing bullet is 1.0. */
function parseVersion(lines) {
	const line = lines.index;
	const [, major, minor] = lines.peek()?.startsWith("- Version:") ? lines.line(/^- Version: (\d+)\.(\d+)$/, "`- Version: <major>.<minor>`") : [
		"",
		"1",
		"0"
	];
	const version = `${major}.${minor}`;
	if (Number(major) < 2) lines.fail(`schema ${version} is no longer supported; regenerate with /walkthrough`, line);
	if (Number(major) > 2) lines.fail(`schema ${version} is newer than this Ariad; update Ariad`, line);
	return version;
}
function isContext(value) {
	return CONTEXTS.includes(value);
}
// src/cli/check-walkthrough.ts
var path = process.argv[2];
if (!path) {
	console.error("usage: node check.mjs <walkthrough.md>");
	process.exit(2);
}
try {
	parseWalkthrough(readFileSync(path, "utf8"));
	console.log("ok");
} catch (e) {
	if (!(e instanceof WalkthroughParseError)) throw e;
	console.error(`${path}:${e.line}: ${e.message}`);
	process.exit(1);
}
