import type { Stop as StopModel } from "../../src/core/walkthrough/model";
import { Anchors, Decision, Empty, Field, Prose, WeakSpot } from "./parts";
import { Mermaid } from "./Mermaid";

export function Stop({ stop }: { stop: StopModel }) {
	return (
		<article>
			<h1>
				Stop {stop.number}: <Prose markdown={stop.title} />
			</h1>
			<Field label="Look for">
				<Prose markdown={stop.lookFor} />
			</Field>
			<Field label="Anchors">
				<Anchors anchors={stop.anchors} />
			</Field>
			<Field label="Tests">
				{stop.tests.length === 0 ? "none" : <Anchors anchors={stop.tests} />}
			</Field>
			{stop.diagram && <Mermaid diagram={stop.diagram} />}
			<h2>Decisions</h2>
			{stop.decisions.length === 0 && <Empty />}
			{stop.decisions.map((d) => (
				<Decision key={d.id} decision={d} />
			))}
			<h2>Weak spots</h2>
			{stop.weakSpots.length === 0 && <Empty />}
			{stop.weakSpots.map((w) => (
				<WeakSpot key={w.id} weakSpot={w} />
			))}
		</article>
	);
}
