import { describe, expect, it } from "vitest";
import { findSymbol, findSymbolFallback, parseAnchor } from "../anchor";

describe("parseAnchor", () => {
	it("parses a bare path", () => {
		expect(parseAnchor("src/a.ts")).toEqual({
			path: "src/a.ts",
			symbol: undefined,
			removed: false,
		});
	});

	it("parses a path and symbol", () => {
		expect(parseAnchor("src/a.ts#resolve")).toEqual({
			path: "src/a.ts",
			symbol: "resolve",
			removed: false,
		});
	});

	it("keeps dots and later hashes in the symbol", () => {
		expect(parseAnchor("SKILL.md#3. Verify #2")).toEqual({
			path: "SKILL.md",
			symbol: "3. Verify #2",
			removed: false,
		});
	});

	it("strips the removed suffix from a symbol or a path", () => {
		expect(parseAnchor("src/a.ts#A.b (removed)")).toEqual({
			path: "src/a.ts",
			symbol: "A.b",
			removed: true,
		});
		expect(parseAnchor("spec.md (removed)")).toEqual({
			path: "spec.md",
			symbol: undefined,
			removed: true,
		});
	});
});

describe("findSymbolFallback", () => {
	it("matches the last dotted segment", () => {
		expect(findSymbolFallback("class A {\n  b() {}\n}", "A.b")).toBe(12);
	});

	it("trims the segment, so a numbered heading matches its text", () => {
		expect(findSymbolFallback("# x\n## 3. Verify", "3. Verify")).toBe(10);
	});

	it("takes the first match, even if it's the wrong one", () => {
		expect(findSymbolFallback("run() // calls run", "run")).toBe(0);
		expect(findSymbolFallback("verify run()", "A.run")).toBe(7);
	});

	it("escapes regex characters", () => {
		expect(findSymbolFallback("a+b $x", "$x")).toBe(4);
		expect(findSymbolFallback("aab a+b", "a+b")).toBe(4);
	});

	it("returns undefined for no match or an empty segment", () => {
		expect(findSymbolFallback("abc", "zzz")).toBeUndefined();
		expect(findSymbolFallback("abc", "A.")).toBeUndefined();
	});
});

describe("findSymbol", () => {
	interface Node {
		name: string;
		children?: Node[];
	}
	const tree: Node[] = [
		{
			name: "A",
			children: [{ name: "b" }, { name: "C", children: [{ name: "b" }] }],
		},
		{ name: "# Steps", children: [{ name: "## 3. Verify" }] },
		{ name: "b" },
	];

	it("matches a full name anywhere in the tree, depth first", () => {
		expect(findSymbol(tree, "b")).toBe(tree[0]?.children?.[0]);
	});

	it("matches markdown headings without their hashes", () => {
		expect(findSymbol(tree, "3. Verify")).toBe(tree[1]?.children?.[0]);
	});

	it("walks a dotted path from the top level", () => {
		expect(findSymbol(tree, "A.C.b")).toBe(
			tree[0]?.children?.[1]?.children?.[0],
		);
		expect(findSymbol(tree, "C.b")).toBeUndefined();
	});

	it("prefers a full-name match over the dotted path", () => {
		const dotted: Node[] = [
			{ name: "A", children: [{ name: "b" }] },
			{ name: "A.b" },
		];
		expect(findSymbol(dotted, "A.b")).toBe(dotted[1]);
	});
});
