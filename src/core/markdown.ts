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
