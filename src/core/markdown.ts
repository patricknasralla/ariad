import MarkdownIt from "markdown-it";

// Walkthrough prose may come from untrusted PRs: never emit raw HTML, links or images.
const md = new MarkdownIt({ html: false, linkify: false }).disable([
	"image",
	"link",
	"autolink",
	"reference",
]);

export const renderMarkdown = (src: string): string => md.render(src);
export const renderInline = (src: string): string => md.renderInline(src);

/** Inline markdown as plain text: markers dropped, code spans kept. Links stay literal, as they render. */
export const plainInline = (src: string): string =>
	(md.parseInline(src, {})[0]?.children ?? [])
		.map((t) =>
			t.type === "softbreak" || t.type === "hardbreak" ? " " : t.content,
		)
		.join("");
