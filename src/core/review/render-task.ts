import type { ReviewSet } from "./model";
import { renderSections } from "./render-sections";

/** The task `.md` for `/respond`, in reviewy's layout. */
export function renderTask(set: ReviewSet, preamble: string): string {
	const { walkthrough, base } = set;
	const header = `# Review comments\n\n${preamble.trim()}\n\nBase commit: \`${base.commit.slice(0, 8)}\` (walkthrough base)\nWalkthrough: \`${walkthrough.id}\` (${walkthrough.path})\n`;
	return header + renderSections(set);
}
