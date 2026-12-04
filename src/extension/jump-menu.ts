import * as vscode from "vscode";
import { plainInline } from "../core/markdown";
import type { Walkthrough } from "../core/walkthrough/model";
import {
	type ChangeKind,
	type Changes,
	pageChange,
} from "../core/walkthrough/sections";

const MARKERS: Record<ChangeKind, string> = { new: "New", changed: "Changed" };

interface PageItem extends vscode.QuickPickItem {
	page: number;
}

/** Quick-pick of the walkthrough's pages, the current one active; resolves to the chosen page. */
export function pickPage(
	walkthrough: Walkthrough,
	changes: Changes,
	current: number,
): Promise<number | undefined> {
	const labels = [
		"Summary",
		...walkthrough.stops.map(
			(s) => `Stop ${s.number}: ${plainInline(s.title)}`,
		),
	];
	const items = labels.map((label, page): PageItem => {
		const change = pageChange(walkthrough, changes, page);
		const marker = change && MARKERS[change];
		const description = [page === current ? "current" : undefined, marker]
			.filter((part) => part !== undefined)
			.join(" · ");
		return { label, description, page };
	});
	// createQuickPick rather than showQuickPick, so the current page can be the active item.
	const pick = vscode.window.createQuickPick<PageItem>();
	pick.placeholder = "Go to page";
	pick.items = items;
	pick.activeItems = items.filter((i) => i.page === current);
	return new Promise((resolve) => {
		pick.onDidAccept(() => {
			resolve(pick.selectedItems[0]?.page);
			pick.hide();
		});
		pick.onDidHide(() => {
			resolve(undefined);
			pick.dispose();
		});
		pick.show();
	});
}
