import type { ChangeKind } from "../../../src/core/walkthrough/sections";

/** "Changed" or "New" since the last Emit or To Clipboard. */
export function Marker({ change }: { change: ChangeKind | undefined }) {
	if (!change) return null;
	return <span class="marker">{change === "new" ? "New" : "Changed"}</span>;
}
