export const PR_DIR = "docs/walkthroughs";

export const taskDir = (branch: string): string =>
	`.agent-temp/${branch}/walkthroughs`;

export interface WalkthroughList {
	prs: string[];
	tasks: string[];
}

/**
 * Takes file names from each directory; returns repo-relative paths.
 * The branch's PR walkthrough is `<PR-id>-<branch>.md`; a branch has one PR.
 */
export function rankWalkthroughs(
	branch: string,
	prNames: string[],
	taskNames: string[],
): WalkthroughList {
	const escaped = branch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const pr = new RegExp(`^\\d+-${escaped}\\.md$`);
	const prs = prNames
		.filter((name) => pr.test(name))
		.map((name) => `${PR_DIR}/${name}`);
	const tasks = taskNames
		.filter((name) => name.endsWith(".md"))
		.sort()
		.map((name) => `${taskDir(branch)}/${name}`);
	return { prs, tasks };
}
