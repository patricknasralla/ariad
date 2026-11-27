export interface Anchor {
	path: string;
	symbol: string | undefined;
	removed: boolean;
}

const REMOVED = " (removed)";

/** Splits on the first `#`, so markdown headings like `SKILL.md#3. Verify` keep their dots. */
export function parseAnchor(raw: string): Anchor {
	const removed = raw.endsWith(REMOVED);
	const rest = removed ? raw.slice(0, -REMOVED.length) : raw;
	const hash = rest.indexOf("#");
	if (hash === -1) return { path: rest, symbol: undefined, removed };
	return { path: rest.slice(0, hash), symbol: rest.slice(hash + 1), removed };
}

/** Offset of the first occurrence of the symbol's last `.` segment, which may be the wrong one. */
export function findSymbolFallback(
	text: string,
	symbol: string,
): number | undefined {
	const segment = symbol.slice(symbol.lastIndexOf(".") + 1).trim();
	if (!segment) return undefined;
	const escaped = segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp(escaped).exec(text)?.index;
}

/** A document symbol, as the host's language server returns it. */
export interface SymbolNode<T> {
	name: string;
	children?: T[];
}

// The markdown provider names headings `## Title`.
const nameOf = (s: { name: string }) => s.name.replace(/^#+\s+/, "");

/** A symbol whose name is the full symbol string anywhere in the tree, else the dotted path `A.B` from the top level. */
export function findSymbol<T extends SymbolNode<T>>(
	symbols: readonly T[],
	symbol: string,
): T | undefined {
	return matchName(symbols, symbol) ?? matchPath(symbols, symbol);
}

function matchName<T extends SymbolNode<T>>(
	symbols: readonly T[],
	name: string,
): T | undefined {
	for (const s of symbols) {
		if (nameOf(s) === name) return s;
		const found = matchName(s.children ?? [], name);
		if (found) return found;
	}
	return undefined;
}

function matchPath<T extends SymbolNode<T>>(
	symbols: readonly T[],
	symbol: string,
): T | undefined {
	let level = symbols;
	let found: T | undefined;
	for (const segment of symbol.split(".")) {
		found = level.find((s) => nameOf(s) === segment);
		if (!found) return undefined;
		level = found.children ?? [];
	}
	return found;
}
