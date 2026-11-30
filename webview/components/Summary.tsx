import type { Walkthrough } from "../../src/core/walkthrough/model";
import { Mermaid } from "./Mermaid";
import { AnchorLink, Decision, Empty, Prose } from "./parts";

export function Summary({ model }: { model: Walkthrough }) {
	return (
		<article>
			<h1>
				Walkthrough {model.headingId}
				{model.title && `: ${model.title}`}
			</h1>
			<p class="meta">
				Id <code>{model.id}</code> · Base <code>{model.base}</code> ·{" "}
				{model.context}
			</p>
			<Prose markdown={model.summary} block />
			<Mermaid diagram={model.diagram} />
			<h2>Cross-cutting decisions</h2>
			{model.decisions.length === 0 && <Empty />}
			{model.decisions.map((d) => (
				<Decision key={d.id} decision={d} />
			))}
			<h2>Skip</h2>
			{model.skip.length === 0 && <Empty />}
			<ul class="skip">
				{model.skip.map((s) => (
					<li key={s.path}>
						<AnchorLink anchor={s.path} />: <Prose markdown={s.why} />
					</li>
				))}
			</ul>
		</article>
	);
}
