import type { Walkthrough } from "./model";

/** Section key → serialised text. */
export type Sections = Record<string, string>;
export type ChangeKind = "changed" | "new";
/** Section key → marker. */
export type Changes = Record<string, ChangeKind>;

export function stopKey(stop: number): string {
	return `stop-${stop}`;
}

/**
 * Every section but the header: `summary`, `manual-tests`, `skip`, `stop-<N>`,
 * and decisions and weak spots by id (`D<N>.<n>`, `W<N>.<n>`).
 */
export function sections(w: Walkthrough): Sections {
	const out: Sections = {
		summary: JSON.stringify({
			summary: w.summary,
			diagram: w.diagram.source,
		}),
		"manual-tests": JSON.stringify(w.manualTests ?? null),
		skip: JSON.stringify(w.skip),
	};
	for (const d of w.decisions) out[d.id] = JSON.stringify(d);
	for (const s of w.stops) {
		out[stopKey(s.number)] = JSON.stringify({
			title: s.title,
			anchor: s.anchor,
			narrative: s.narrative,
			diagram: s.diagram?.source,
		});
		for (const d of s.decisions) out[d.id] = JSON.stringify(d);
		for (const ws of s.weakSpots) out[ws.id] = JSON.stringify(ws);
	}
	return out;
}

/** Sections of `current` that differ from `baseline` or are absent from it. */
export function changes(baseline: Sections, current: Sections): Changes {
	const out: Changes = {};
	for (const [key, text] of Object.entries(current)) {
		const before = baseline[key];
		if (before === undefined) out[key] = "new";
		else if (before !== text) out[key] = "changed";
	}
	return out;
}
