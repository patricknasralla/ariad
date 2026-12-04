import { useEffect, useRef } from "preact/hooks";
import type { Walkthrough } from "../../src/core/walkthrough/model";
import type { Changes } from "../../src/core/walkthrough/sections";
import { post } from "../vscode";
import { Mermaid } from "./Mermaid";
import { AnchorPill } from "./parts/AnchorPill";
import { Decision } from "./parts/Decision";
import { Empty } from "./parts/Empty";
import { Marker } from "./parts/Marker";
import { Prose } from "./parts/Prose";

export function Summary({
	model,
	changes,
}: {
	model: Walkthrough;
	changes: Changes;
}) {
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
			<Marker change={changes.summary} />
			<div class="narrative">
				<Prose markdown={model.summary} block />
			</div>
			<Mermaid diagram={model.diagram} />
			<h2>Cross-cutting decisions</h2>
			{model.decisions.length === 0 && <Empty />}
			{model.decisions.map((d) => (
				<Decision key={d.id} decision={d} change={changes[d.id]} />
			))}
			<h2>
				Manual tests
				<Marker change={changes["manual-tests"]} />
			</h2>
			{model.manualTests === undefined ? (
				<Empty />
			) : (
				<ManualTests markdown={model.manualTests} />
			)}
			<h2>
				Skip
				<Marker change={changes.skip} />
			</h2>
			{model.skip.length === 0 && <Empty />}
			<ul class="skip">
				{model.skip.map((s) => (
					<li key={s.path}>
						<AnchorPill anchor={s.path} /> <Prose markdown={s.why} />
					</li>
				))}
			</ul>
		</article>
	);
}

/** Adds a Copy button to each rendered code block, copying through the host. */
function ManualTests({ markdown }: { markdown: string }) {
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		for (const pre of ref.current?.querySelectorAll("pre") ?? []) {
			const button = document.createElement("button");
			button.type = "button";
			button.className = "icon copy";
			button.title = "Copy";
			button.ariaLabel = "Copy";
			const icon = document.createElement("span");
			icon.className = "codicon codicon-copy";
			icon.ariaHidden = "true";
			button.append(icon);
			const text = pre.querySelector("code")?.textContent ?? "";
			button.addEventListener("click", () => post({ type: "copyCode", text }));
			pre.append(button);
		}
	}, [markdown]);

	return (
		<div ref={ref} class="manual-tests">
			<Prose markdown={markdown} block />
		</div>
	);
}
