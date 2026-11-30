import type { Stop as StopModel } from "../../src/core/walkthrough/model";
import { type Changes, stopKey } from "../../src/core/walkthrough/sections";
import { Mermaid } from "./Mermaid";
import {
	AnchorLink,
	Decision,
	Empty,
	Field,
	Marker,
	Prose,
	WeakSpot,
} from "./parts";

export function Stop({ stop, changes }: { stop: StopModel; changes: Changes }) {
	return (
		<article>
			{/* One block: the `stop-<N>` section and its marker. */}
			<section>
				<h1>
					Stop {stop.number}: <Prose markdown={stop.title} />
					<Marker change={changes[stopKey(stop.number)]} />
				</h1>
				<Field label="Anchor">
					<AnchorLink anchor={stop.anchor} />
				</Field>
				<Prose markdown={stop.narrative} block />
				{stop.diagram && <Mermaid diagram={stop.diagram} />}
			</section>
			<h2>Decisions</h2>
			{stop.decisions.length === 0 && <Empty />}
			{stop.decisions.map((d) => (
				<Decision key={d.id} decision={d} change={changes[d.id]} />
			))}
			<h2>Weak spots</h2>
			{stop.weakSpots.length === 0 && <Empty />}
			{stop.weakSpots.map((w) => (
				<WeakSpot key={w.id} weakSpot={w} change={changes[w.id]} />
			))}
		</article>
	);
}
