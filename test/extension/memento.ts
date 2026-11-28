import type * as vscode from "vscode";

export function memento(): vscode.Memento {
	const values = new Map<string, unknown>();
	return {
		keys: () => [...values.keys()],
		get: <T>(key: string, fallback?: T) =>
			(values.has(key) ? values.get(key) : fallback) as T,
		update: async (key: string, value: unknown) => {
			values.set(key, value);
		},
	};
}
