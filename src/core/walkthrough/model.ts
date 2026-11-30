export type Context = "full" | "compacted" | "fresh" | "overview";

/** Prose fields hold raw markdown. Anchors are raw strings, ` (removed)` suffix included. */
export interface Walkthrough {
	/** `<id>` from the `# Walkthrough <id>: <title>` heading. */
	headingId: string;
	title: string | undefined;
	/** `<major>.<minor>` from the header, e.g. `2.0`. */
	version: string;
	id: string;
	base: string;
	context: Context;
	mode: "task" | "pr";
	summary: string;
	diagram: Diagram;
	decisions: Decision[];
	/** Raw markdown up to `## Skip`; `undefined` for `None.`. */
	manualTests: string | undefined;
	skip: SkipEntry[];
	stops: Stop[];
}

export interface Diagram {
	source: string;
	nodes: DiagramNode[];
}

export interface DiagramNode {
	stop: number;
	anchor: string;
}

export interface Decision {
	/** `D<stop>.<n>` */
	id: string;
	title: string;
	anchors: string[];
	/** Empty for `none`. */
	tests: string[];
	why: string;
	alternatives: string;
	departure: string | undefined;
}

export interface WeakSpot {
	/** `W<stop>.<n>` */
	id: string;
	title: string;
	anchors: string[];
	detail: string;
}

export interface SkipEntry {
	path: string;
	why: string;
}

export interface Stop {
	number: number;
	title: string;
	anchor: string;
	narrative: string;
	diagram: Diagram | undefined;
	decisions: Decision[];
	weakSpots: WeakSpot[];
}
