import type { ReviewSet } from "./model";
import { renderSections } from "./render-sections";

/**
 * The PR-mode clipboard review, for pasting into GitHub. No preamble.
 * Shas are full and bare so GitHub links them to their commits.
 */
export function renderPr(set: ReviewSet, title: string, head: string): string {
	const header = `## Review: ${title}\n\n- Walkthrough: \`${set.walkthrough.id}\`\n- Base: ${set.base.commit}\n- Reviewed at: ${head}\n`;
	return header + renderSections(set);
}
