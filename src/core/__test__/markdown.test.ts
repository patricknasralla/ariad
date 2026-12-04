import { describe, expect, it } from "vitest";
import { plainInline, renderInline, renderMarkdown } from "../markdown";

const renderers = [
	["renderMarkdown", renderMarkdown],
	["renderInline", renderInline],
] as const;

describe.each(renderers)("%s on hostile input", (_, render) => {
	it("escapes raw <img onerror>", () => {
		const out = render("<img src=x onerror=alert(1)>");
		expect(out).not.toContain("<img");
		expect(out).toContain("&lt;img src=x onerror=alert(1)&gt;");
	});

	it("escapes raw <script>", () => {
		expect(render("<script>alert(1)</script>")).not.toContain("<script");
	});

	it("renders a javascript: link as text", () => {
		const out = render("[x](javascript:alert(1))");
		expect(out).not.toContain("<a");
		expect(out).not.toContain("href");
	});

	it("can't break out of an attribute with a quoted link URL", () => {
		const out = render('[x](https://a" onmouseover="alert(1))');
		expect(out).not.toContain("<a");
		expect(out).not.toMatch(/<[^>]*onmouseover/);
	});

	it("renders a plain link as text", () => {
		expect(render("[x](https://example.com)")).not.toContain("<a");
	});

	it("renders a plain image as text", () => {
		expect(render("![x](https://example.com/a.png)")).not.toContain("<img");
	});

	it("renders an autolink as text", () => {
		expect(render("<https://example.com>")).not.toContain("<a");
	});
});

describe("renderMarkdown", () => {
	it("shows a reference definition as text instead of dropping it", () => {
		const out = renderMarkdown("[x]: https://example.com\n\n[x]");
		expect(out).not.toContain("<a");
		expect(out).toContain("[x]: https://example.com");
	});
});

describe("plainInline", () => {
	it("keeps code span content and drops its backticks", () => {
		expect(plainInline("`/to-pr` and `a*b`")).toBe("/to-pr and a*b");
	});

	it("drops emphasis markers", () => {
		expect(plainInline("**bold**, *em* and _em_")).toBe("bold, em and em");
	});

	it("leaves links as written, since they render as text", () => {
		expect(plainInline("see [x](https://example.com)")).toBe(
			"see [x](https://example.com)",
		);
	});

	it("decodes entities and keeps raw HTML as text", () => {
		expect(plainInline("a &amp; <b>")).toBe("a & <b>");
	});
});
