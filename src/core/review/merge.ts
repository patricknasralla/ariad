import type { DraftSet, ReviewSet } from "./model";

/** Restored line comments get new ids after the current ones; the general comment is restored text, then current. */
export function merge(current: DraftSet, restored: ReviewSet): DraftSet {
	let id = Math.max(0, ...current.comments.map((c) => c.id));
	const comments = [...current.comments];
	let general = "";
	for (const c of restored.comments) {
		if (c.anchor) comments.push({ id: ++id, ...c.anchor, body: c.body });
		else general = c.body;
	}
	return {
		// Only the restored text is trimmed, so the separator stays one blank line.
		general: [general.trimEnd(), current.general]
			.filter((text) => text.trim())
			.join("\n\n"),
		comments,
		copiedSinceEdit: false,
	};
}
