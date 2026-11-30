import type * as vscode from "vscode";
import type { Draft, DraftSet } from "../core/review/model";

const KEY = "ariad.drafts";
const EMPTY: DraftSet = { general: "", comments: [] };

/** Draft comments in `workspaceState`, saved on every change. */
export class Drafts {
	constructor(
		private readonly memento: vscode.Memento,
		private readonly onChange: () => void,
	) {}

	get value(): DraftSet {
		return this.memento.get<DraftSet>(KEY, EMPTY);
	}

	get isEmpty(): boolean {
		const { general, comments } = this.value;
		return comments.length === 0 && general.trim() === "";
	}

	async add(draft: Omit<Draft, "id">): Promise<Draft> {
		const { comments } = this.value;
		const id = Math.max(0, ...comments.map((c) => c.id)) + 1;
		const added = { id, ...draft };
		await this.save({ comments: [...comments, added] });
		return added;
	}

	async setBody(id: number, body: string): Promise<void> {
		await this.save({
			comments: this.value.comments.map((c) =>
				c.id === id ? { ...c, body } : c,
			),
		});
	}

	async remove(id: number): Promise<void> {
		await this.save({
			comments: this.value.comments.filter((c) => c.id !== id),
		});
	}

	async setGeneral(general: string): Promise<void> {
		await this.save({ general });
	}

	async clear(): Promise<void> {
		await this.replace(EMPTY);
	}

	async replace(value: DraftSet): Promise<void> {
		await this.memento.update(KEY, value);
		this.onChange();
	}

	private save(change: Partial<DraftSet>) {
		return this.replace({ ...this.value, ...change });
	}
}
