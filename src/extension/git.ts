import * as vscode from "vscode";

// The subset of the built-in vscode.git API (extensions/git/src/api/git.d.ts) that Ariad uses.
interface GitApi {
	readonly repositories: Repository[];
	readonly onDidOpenRepository: vscode.Event<Repository>;
	toGitUri(uri: vscode.Uri, ref: string): vscode.Uri;
}

interface Repository {
	readonly state: {
		readonly HEAD:
			| { readonly name?: string; readonly commit?: string }
			| undefined;
		readonly onDidChange: vscode.Event<void>;
	};
	diffWith(ref: string, path: string): Promise<string>;
}

export interface Git extends vscode.Disposable {
	branch(): string | undefined;
	readonly onBranchChange: vscode.Event<void>;
	/** Undefined before the repository opens or on an unborn branch. */
	head(): string | undefined;
	/** Unified diff of the file from `ref` to the working tree; empty for an untracked file or before the repository opens. */
	diffWith(ref: string, uri: vscode.Uri): Promise<string>;
	/** A `git:` URI for the file's content at `ref`; reading it throws if the file is absent there. */
	gitUri(uri: vscode.Uri, ref: string): vscode.Uri;
}

/** Tracks the workspace's single repository, which may open after activation. */
export async function createGit(): Promise<Git> {
	const extension = vscode.extensions.getExtension<{
		getAPI(version: 1): GitApi;
	}>("vscode.git");
	if (!extension)
		throw new Error("Ariad: the built-in git extension is missing");
	const api = (await extension.activate()).getAPI(1);

	const emitter = new vscode.EventEmitter<void>();
	const disposables: vscode.Disposable[] = [emitter];
	let repository: Repository | undefined;
	let branch: string | undefined;

	const track = (repo: Repository) => {
		if (repository) return;
		repository = repo;
		const update = () => {
			const name = repo.state.HEAD?.name;
			if (name === branch) return;
			branch = name;
			emitter.fire();
		};
		disposables.push(repo.state.onDidChange(update));
		update();
	};

	api.repositories.forEach(track);
	disposables.push(api.onDidOpenRepository(track));

	return {
		branch: () => branch,
		onBranchChange: emitter.event,
		head: () => repository?.state.HEAD?.commit,
		diffWith: async (ref, uri) =>
			repository ? repository.diffWith(ref, uri.fsPath) : "",
		gitUri: (uri, ref) => api.toGitUri(uri, ref),
		dispose: () => {
			for (const d of disposables) d.dispose();
		},
	};
}
