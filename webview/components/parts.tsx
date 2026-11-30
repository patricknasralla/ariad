import type { ComponentChildren } from "preact";
import snarkdown from "snarkdown";
import type {
	Decision as DecisionModel,
	WeakSpot as WeakSpotModel,
} from "../../src/core/walkthrough/model";
import type { ChangeKind } from "../../src/core/walkthrough/sections";
import { post } from "../vscode";

// No sanitisation: walkthroughs are local files (spec: out of scope for the prototype).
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
			dangerouslySetInnerHTML={{ __html: snarkdown(markdown) }}
		/>
	);
}

export function Field({
	label,
	children,
}: {
	label: string;
	children: ComponentChildren;
}) {
	return (
		<p class="field">
			<span class="label">{label}:</span> {children}
		</p>
	);
}

export function AnchorLink({ anchor }: { anchor: string }) {
	return (
		<button
			type="button"
			class="anchor"
			onClick={() => post({ type: "anchor", anchor })}
		>
			<code>{anchor}</code>
		</button>
	);
}

export function Anchors({ anchors }: { anchors: string[] }) {
	return (
		<span class="anchors">
			{anchors.map((a) => (
				<AnchorLink key={a} anchor={a} />
			))}
		</span>
	);
}

export function Empty() {
	return <p class="empty">None.</p>;
}

/** "Changed" or "New" since the last Emit or To Clipboard. */
export function Marker({ change }: { change: ChangeKind | undefined }) {
	if (!change) return null;
	return <span class="marker">{change === "new" ? "New" : "Changed"}</span>;
}

export function Decision({
	decision,
	change,
}: {
	decision: DecisionModel;
	change?: ChangeKind;
}) {
	return (
		<section class="entry-block">
			<h3>
				{decision.id}: <Prose markdown={decision.title} />
				<Marker change={change} />
			</h3>
			<Field label="Anchors">
				<Anchors anchors={decision.anchors} />
			</Field>
			<Field label="Tests">
				{decision.tests.length === 0 ? (
					"none"
				) : (
					<Anchors anchors={decision.tests} />
				)}
			</Field>
			<Field label="Why">
				<Prose markdown={decision.why} />
			</Field>
			<Field label="Alternatives">
				<Prose markdown={decision.alternatives} />
			</Field>
			{decision.departure && (
				<Field label="Departure">
					<Prose markdown={decision.departure} />
				</Field>
			)}
		</section>
	);
}

export function WeakSpot({
	weakSpot,
	change,
}: {
	weakSpot: WeakSpotModel;
	change?: ChangeKind;
}) {
	return (
		<section class="entry-block">
			<h3>
				{weakSpot.id}: <Prose markdown={weakSpot.title} />
				<Marker change={change} />
			</h3>
			<Field label="Anchors">
				<Anchors anchors={weakSpot.anchors} />
			</Field>
			<Field label="Detail">
				<Prose markdown={weakSpot.detail} />
			</Field>
		</section>
	);
}
