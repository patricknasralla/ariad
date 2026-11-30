import type * as vscode from "vscode";
import type { Walkthrough } from "../core/walkthrough/model";
import {
	type Changes,
	changes,
	type Sections,
	sections,
} from "../core/walkthrough/sections";

const KEY = "ariad.baselines";

/** Section snapshots per stored walkthrough path, taken at Emit or To Clipboard. Never cleaned up. */
export class Baselines {
	constructor(private readonly memento: vscode.Memento) {}

	get(path: string): Sections | undefined {
		return this.all()[path];
	}

	async set(path: string, walkthrough: Walkthrough): Promise<void> {
		await this.memento.update(KEY, {
			...this.all(),
			[path]: sections(walkthrough),
		});
	}

	/** `{}` when no baseline exists for `path`. */
	changes(path: string, walkthrough: Walkthrough): Changes {
		const baseline = this.get(path);
		return baseline ? changes(baseline, sections(walkthrough)) : {};
	}

	private all(): Record<string, Sections> {
		return this.memento.get<Record<string, Sections>>(KEY, {});
	}
}
