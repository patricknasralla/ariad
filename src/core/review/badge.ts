import { changes, type Sections } from "../walkthrough/sections";

/** A task row's review state in the list. */
export type Badge = "emitted" | "updated";

/**
 * The badge of a task whose review file exists (without one there's none): `updated` if the walkthrough
 * differs from its baseline, else `emitted`; an unparsable walkthrough (`current` undefined) or a missing baseline counts as `emitted`.
 */
export function badge(
	baseline: Sections | undefined,
	current: Sections | undefined,
): Badge {
	if (!baseline || !current) return "emitted";
	return Object.keys(changes(baseline, current)).length > 0
		? "updated"
		: "emitted";
}
