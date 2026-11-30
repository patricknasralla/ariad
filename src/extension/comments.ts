import * as vscode from "vscode";
import { type HunkRanges, hunkRanges, newFileRanges } from "../core/hunks";
import type { Draft } from "../core/review/model";
import { type Span, selectionOf, spanOf } from "../core/review/selection";
import type { Walkthrough } from "../core/walkthrough/model";
import type { Drafts } from "./drafts";
import type { Git } from "./git";

/** The open (not frozen) walkthrough, else undefined. */
export type OpenWalkthrough = () =>
	| Pick<Walkthrough, "base" | "mode">
	| undefined;

class DraftComment implements vscode.Comment {
	mode = vscode.CommentMode.Preview;
	readonly author = { name: "Draft" };
	constructor(
		readonly id: number,
		public body: string | vscode.MarkdownString,
		readonly thread: vscode.CommentThread,
	) {}
}

/** One thread per line draft, shown only while a walkthrough is open. */
export class Comments implements vscode.Disposable {
	readonly controller = vscode.comments.createCommentController(
		"ariad",
		"Ariad",
	);
	private readonly threads = new Map<number, vscode.CommentThread>();
	// What the threads and ranges were last built for.
	private shown: Pick<Walkthrough, "base" | "mode"> | undefined;
	private readonly ranges: vscode.CommentingRangeProvider = {
		provideCommentingRanges: async (document) => {
			const open = this.openWalkthrough();
			const target = open && this.target(document.uri, open.base);
			if (!target) return [];
			if (open.mode === "task")
				return [new vscode.Range(0, 0, document.lineCount - 1, 0)];
			const ranges = await this.hunks(target.file, open.base, document);
			return ranges[target.side].map(
				({ start, end }) => new vscode.Range(start - 1, 0, end - 1, 0),
			);
		},
	};

	constructor(
		private readonly root: vscode.Uri,
		private readonly git: Git,
		private readonly drafts: Drafts,
		private readonly openWalkthrough: OpenWalkthrough,
	) {
		this.controller.commentingRangeProvider = this.ranges;
	}

	/**
	 * Builds the threads when a walkthrough opens or unfreezes, and disposes them when it closes or freezes.
	 * A reload that changes `Base` or the mode rebuilds them.
	 */
	sync(): void {
		const open = this.openWalkthrough();
		if (open?.base === this.shown?.base && open?.mode === this.shown?.mode)
			return;
		this.rebuild();
	}

	/** Rebuilds the threads from the drafts, e.g. after emit or restore replaced them. */
	rebuild(): void {
		const open = this.openWalkthrough();
		this.shown = open && { base: open.base, mode: open.mode };
		// Assigning the provider makes VS Code ask for the ranges again.
		this.controller.commentingRangeProvider = this.ranges;
		for (const thread of this.threads.values()) thread.dispose();
		this.threads.clear();
		if (open)
			for (const draft of this.drafts.value.comments)
				this.show(draft, open.base);
	}

	async create({ thread, text }: vscode.CommentReply): Promise<void> {
		const open = this.openWalkthrough();
		const target = open && this.target(thread.uri, open.base);
		if (!target || !thread.range || !text.trim()) {
			thread.dispose();
			return;
		}
		const document = await vscode.workspace.openTextDocument(thread.uri);
		const selection = selectionOf(
			thread.range,
			(line) => document.lineAt(line).text.length,
		);
		const draft = await this.drafts.add({ ...target, selection, body: text });
		this.adopt(thread, draft);
	}

	edit(comment: DraftComment): void {
		this.setMode(comment, vscode.CommentMode.Editing);
	}

	async save(comment: DraftComment): Promise<void> {
		const { body } = comment;
		await this.drafts.setBody(
			comment.id,
			typeof body === "string" ? body : body.value,
		);
		this.setMode(comment, vscode.CommentMode.Preview);
	}

	cancel(comment: DraftComment): void {
		const draft = this.drafts.value.comments.find((c) => c.id === comment.id);
		if (draft) comment.body = draft.body;
		this.setMode(comment, vscode.CommentMode.Preview);
	}

	async delete(comment: DraftComment): Promise<void> {
		await this.drafts.remove(comment.id);
		comment.thread.dispose();
		this.threads.delete(comment.id);
	}

	dispose(): void {
		this.controller.dispose();
	}

	private show(draft: Draft, base: string) {
		const thread = this.controller.createCommentThread(
			draftUri(this.root, this.git, draft, base),
			toRange(spanOf(draft.selection)),
			[],
		);
		this.adopt(thread, draft);
	}

	private adopt(thread: vscode.CommentThread, draft: Draft) {
		thread.comments = [new DraftComment(draft.id, draft.body, thread)];
		thread.canReply = false;
		thread.collapsibleState = vscode.CommentThreadCollapsibleState.Expanded;
		this.threads.set(draft.id, thread);
	}

	private setMode(comment: DraftComment, mode: vscode.CommentMode) {
		comment.mode = mode;
		// Reassigning the comments is what makes VS Code re-render them.
		comment.thread.comments = [comment];
	}

	private async hunks(
		file: string,
		base: string,
		document: vscode.TextDocument,
	): Promise<HunkRanges> {
		const uri = vscode.Uri.joinPath(this.root, file);
		// The git file system provider throws for a path absent at the ref.
		const atBase = await vscode.workspace.fs
			.stat(this.git.gitUri(uri, base))
			.then(
				() => true,
				() => false,
			);
		if (!atBase) return newFileRanges(document.lineCount);
		return hunkRanges(await this.git.diffWith(base, uri));
	}

	/** A working-tree file in the repo (`new`), or its `git:` document at `Base` (`old`). */
	private target(
		uri: vscode.Uri,
		base: string,
	): Pick<Draft, "file" | "side"> | undefined {
		const relative = (file: vscode.Uri) =>
			vscode.workspace.asRelativePath(file, false);
		// `asRelativePath` is relative to the file's own folder, so only `root` qualifies.
		const inRoot = (file: vscode.Uri) =>
			vscode.workspace.getWorkspaceFolder(file)?.uri.toString() ===
			this.root.toString();
		if (uri.scheme === "file")
			return inRoot(uri) ? { file: relative(uri), side: "new" } : undefined;
		if (uri.scheme !== "git") return undefined;
		const file = gitFile(uri);
		if (
			file &&
			inRoot(file) &&
			this.git.gitUri(file, base).toString() === uri.toString()
		)
			return { file: relative(file), side: "old" };
		return undefined;
	}
}

/** The thread commands behind the comment menus, which pass the comment (or, for create, the reply). */
export function registerCommentCommands(comments: Comments): vscode.Disposable {
	const onComment =
		(run: (comment: DraftComment) => unknown) => (arg: unknown) =>
			arg instanceof DraftComment ? run(arg) : undefined;
	return vscode.Disposable.from(
		vscode.commands.registerCommand(
			"ariad.comment.create",
			(reply: vscode.CommentReply) => comments.create(reply),
		),
		vscode.commands.registerCommand(
			"ariad.comment.edit",
			onComment((c) => comments.edit(c)),
		),
		vscode.commands.registerCommand(
			"ariad.comment.save",
			onComment((c) => comments.save(c)),
		),
		vscode.commands.registerCommand(
			"ariad.comment.cancel",
			onComment((c) => comments.cancel(c)),
		),
		vscode.commands.registerCommand(
			"ariad.comment.delete",
			onComment((c) => comments.delete(c)),
		),
	);
}

/** The working-tree file for a `new` draft, its `git:` document at `base` for `old`. */
export function draftUri(
	root: vscode.Uri,
	git: Git,
	draft: Pick<Draft, "file" | "side">,
	base: string,
): vscode.Uri {
	const file = vscode.Uri.joinPath(root, draft.file);
	return draft.side === "new" ? file : git.gitUri(file, base);
}

// The git extension's `git:` URIs carry `{ path, ref }` as JSON in the query.
function gitFile(uri: vscode.Uri): vscode.Uri | undefined {
	try {
		const query: unknown = JSON.parse(uri.query);
		if (
			typeof query === "object" &&
			query !== null &&
			"path" in query &&
			typeof query.path === "string"
		)
			return vscode.Uri.file(query.path);
	} catch {}
	return undefined;
}

function toRange({ start, end }: Span): vscode.Range {
	return new vscode.Range(start.line, start.character, end.line, end.character);
}
