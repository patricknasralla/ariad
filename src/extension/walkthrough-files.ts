import * as vscode from "vscode";
import {
	PR_DIR,
	rankWalkthroughs,
	taskDir,
	type WalkthroughList,
} from "../core/discovery";

export async function discover(
	root: vscode.Uri,
	branch: string | undefined,
): Promise<WalkthroughList> {
	if (!branch) return { prs: [], tasks: [] };
	const [prNames, taskNames] = await Promise.all([
		fileNames(root, PR_DIR),
		fileNames(root, taskDir(branch)),
	]);
	return rankWalkthroughs(branch, prNames, taskNames);
}

// readDirectory rather than findFiles: findFiles skips git-ignored .agent-temp.
async function fileNames(root: vscode.Uri, dir: string): Promise<string[]> {
	try {
		const entries = await vscode.workspace.fs.readDirectory(
			vscode.Uri.joinPath(root, dir),
		);
		return entries
			.filter(([, type]) => (type & vscode.FileType.File) !== 0)
			.map(([name]) => name);
	} catch {
		return [];
	}
}
