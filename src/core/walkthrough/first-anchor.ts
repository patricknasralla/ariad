import type { Walkthrough } from "./model";

/** A stop's first anchor, or on the summary (page 0) the first cross-cutting decision's. */
export function firstAnchor(
	walkthrough: Walkthrough,
	page: number,
): string | undefined {
	return page === 0
		? walkthrough.decisions[0]?.anchors[0]
		: walkthrough.stops[page - 1]?.anchors[0];
}
