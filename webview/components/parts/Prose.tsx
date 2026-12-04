import { renderInline, renderMarkdown } from "../../../src/core/markdown";

export function Prose({
	markdown,
	block,
}: {
	markdown: string;
	block?: boolean;
}) {
	const Tag = block ? "div" : "span";
	return (
		<Tag
			class="prose"
			dangerouslySetInnerHTML={{
				__html: block ? renderMarkdown(markdown) : renderInline(markdown),
			}}
		/>
	);
}
