import type { Decision, Diagram, SkipEntry, Stop, WeakSpot } from "./model";

export class WalkthroughParseError extends Error {
	constructor(
		/** 1-based. */
		readonly line: number,
		message: string,
	) {
		super(message);
		this.name = "WalkthroughParseError";
	}
}

/** A cursor over the lines; `index` is the 1-based number of the next line. */
export class WalkthroughLines {
	private readonly lines: string[];
	private i = 0;
	/** Every diagram node seen, checked against the stop count at the end. */
	readonly nodes: { stop: number; line: number }[] = [];

	constructor(text: string) {
		this.lines = text.replace(/\r\n/g, "\n").split("\n");
	}

	get index(): number {
		return this.i + 1;
	}

	done(): boolean {
		return this.lines.slice(this.i).every((l) => l.trim() === "");
	}

	peek(): string | undefined {
		return this.lines[this.i];
	}

	next(): string {
		const line = this.lines[this.i];
		if (line === undefined) this.fail("unexpected end of file");
		this.i++;
		return line;
	}

	fail(message: string, line = this.index): never {
		throw new WalkthroughParseError(Math.min(line, this.lines.length), message);
	}

	blank(): void {
		while (this.peek()?.trim() === "") this.i++;
	}

	/** Skips blank lines, then requires a line matching `pattern`. */
	match(pattern: RegExp, expected: string): RegExpExecArray {
		this.blank();
		return this.line(pattern, expected);
	}

	/** Requires the next line, blank or not, to match `pattern`. */
	line(pattern: RegExp, expected: string): RegExpExecArray {
		const line = this.index;
		const m = pattern.exec(this.next());
		if (!m) this.fail(`expected ${expected}`, line);
		return m;
	}

	section(heading: string): void {
		this.match(new RegExp(`^${escapeRegex(heading)}$`), `\`${heading}\``);
	}

	/** List items are contiguous: no blank line before a field. */
	field(key: string): string {
		return this.line(
			new RegExp(`^- ${escapeRegex(key)}: (.+)$`),
			`\`- ${key}:\``,
		)[1];
	}

	backticked(value: string, key: string): string {
		const m = /^`([^`]+)`$/.exec(value);
		if (!m) this.fail(`${key} must be one backticked value`, this.index - 1);
		return m[1];
	}

	anchors(key: string): string[] {
		const value = this.field(key);
		if (!/^`[^`]+`(, `[^`]+`)*$/.test(value))
			this.fail(
				`${key} must be comma-separated backticked anchors`,
				this.index - 1,
			);
		return [...value.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
	}

	/** Parses `next` unless the section body is `None.`; requires at least one entry otherwise. */
	orNone<T>(next: () => T[]): T[] {
		this.blank();
		if (this.peek() === "None.") {
			this.i++;
			return [];
		}
		const items = next();
		if (items.length === 0) this.fail("expected entries or `None.`");
		return items;
	}

	private atHeading(prefix: string): boolean {
		this.blank();
		return this.peek()?.startsWith(prefix) ?? false;
	}

	private entryHeading(
		kind: "D" | "W",
		stop: number,
	): { id: string; title: string } {
		const [, n, title] = this.match(
			new RegExp(`^#### ${kind}${stop}\\.(\\d+): (.+)$`),
			`\`#### ${kind}${stop}.<n>: <title>\``,
		);
		this.blank();
		return { id: `${kind}${stop}.${n}`, title };
	}

	decisions(stop: number): Decision[] {
		const out: Decision[] = [];
		while (this.atHeading("#### ")) {
			const { id, title } = this.entryHeading("D", stop);
			const anchors = this.anchors("Anchors");
			const tests = this.optionalAnchors("Tests");
			const why = this.field("Why");
			const alternatives = this.field("Alternatives");
			const departure = this.peek()?.startsWith("- Departure: ")
				? this.field("Departure")
				: undefined;
			out.push({
				id,
				title,
				anchors,
				tests,
				why,
				alternatives,
				departure,
			});
		}
		return out;
	}

	weakSpots(stop: number): WeakSpot[] {
		const out: WeakSpot[] = [];
		while (this.atHeading("#### ")) {
			const { id, title } = this.entryHeading("W", stop);
			const anchors = this.anchors("Anchors");
			const detail = this.field("Detail");
			out.push({ id, title, anchors, detail });
		}
		return out;
	}

	skipEntries(): SkipEntry[] {
		const out: SkipEntry[] = [];
		while (this.peek()?.startsWith("- ")) {
			const [, path, why] = this.line(
				/^- `([^`]+)`: (.+)$/,
				"`` - `<path>`: <why> ``",
			);
			out.push({ path, why });
		}
		return out;
	}

	stop(number: number): Stop {
		const [, title] = this.match(
			new RegExp(`^## Stop ${number}: (.+)$`),
			`\`## Stop ${number}: <title>\``,
		);
		this.blank();
		const anchor = this.backticked(this.field("Anchor"), "Anchor");
		const narrative = this.narrative(
			"Stop narrative",
			(l) => l === "```mermaid" || l === "### Decisions",
			"```mermaid or `### Decisions`",
		);
		const diagram = this.peek() === "```mermaid" ? this.mermaid() : undefined;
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
			weakSpots,
		};
	}

	/**
	 * Plain paragraphs up to the line `end` accepts, trimmed and non-empty.
	 * Refuses headings, fences and list lines, since narratives are paragraphs only.
	 */
	narrative(
		label: string,
		end: (line: string) => boolean,
		expected: string,
	): string {
		this.blank();
		const start = this.index;
		const prose: string[] = [];
		for (let line = this.peek() ?? ""; !end(line); line = this.peek() ?? "") {
			if (this.done()) this.fail(`${label} must end at ${expected}`, start);
			if (/^ {0,3}#{1,6}(\s|$)/.test(line))
				this.fail(`${label} can't contain a heading; expected ${expected}`);
			if (/^ {0,3}(```|~~~)/.test(line))
				this.fail(`${label} can't contain a fence other than \`\`\`mermaid`);
			if (/^\s*([-*+]|\d+\.)\s/.test(line))
				this.fail(`${label} can't contain a list`);
			prose.push(this.next());
		}
		const text = prose.join("\n").trim();
		if (!text) this.fail(`${label} is empty`, start);
		return text;
	}

	/** Raw markdown up to `## Skip`; `undefined` for `None.`. */
	manualTests(): string | undefined {
		this.blank();
		if (this.peek() === "None.") {
			this.i++;
			return undefined;
		}
		const start = this.index;
		const body: string[] = [];
		while (this.peek() !== "## Skip") {
			if (this.i >= this.lines.length)
				this.fail("Manual tests must end at `## Skip`", start);
			body.push(this.next());
		}
		const text = body.join("\n").trim();
		if (!text) this.fail("expected Manual tests content or `None.`", start);
		return text;
	}

	/** `- <key>: none` → `[]`; otherwise backticked anchors. */
	private optionalAnchors(key: string): string[] {
		if (this.peek() !== `- ${key}: none`) return this.anchors(key);
		this.i++;
		return [];
	}

	mermaid(): Diagram {
		this.match(/^```mermaid$/, "```mermaid");
		const start = this.index;
		const body: string[] = [];
		while (this.peek() !== "```") {
			if (this.i >= this.lines.length)
				this.fail("unclosed ```mermaid block", start - 1);
			body.push(this.next());
		}
		this.i++;
		const nodes: Diagram["nodes"] = [];
		body.forEach((text, offset) => {
			// Every node shape other than `["..."]` is refused, so no label escapes the check.
			if (/[\w-]\s*(?:\[(?!")|[({])/.test(text.replace(/"[^"]*"/g, '""')))
				this.fail(
					'diagram nodes must use `id["[<stop>] <anchor>"]`',
					start + offset,
				);
			for (const [, label] of text.matchAll(/\["([^"]*)"\]/g)) {
				const m = /^\[(\d+)\] (.+)$/.exec(label);
				if (!m)
					this.fail(
						`diagram node "${label}" needs a \`[<stop>] <anchor>\` label`,
						start + offset,
					);
				const stop = Number(m[1]);
				nodes.push({ stop, anchor: m[2] });
				this.nodes.push({ stop, line: start + offset });
			}
		});
		return { source: body.join("\n"), nodes };
	}
}

function escapeRegex(s: string): string {
	return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
