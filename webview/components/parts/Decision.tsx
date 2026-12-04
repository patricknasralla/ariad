import type { Decision as DecisionModel } from "../../../src/core/walkthrough/model";
import type { ChangeKind } from "../../../src/core/walkthrough/sections";
import { Icon } from "../Icon";
import { AnchorPills } from "./AnchorPill";
import { Field } from "./Field";
import { Marker } from "./Marker";
import { Prose } from "./Prose";

export function Decision({
	decision,
	change,
}: {
	decision: DecisionModel;
	change?: ChangeKind;
}) {
	return (
		<section class="card">
			<h3>
				{decision.id}: <Prose markdown={decision.title} />
				<Marker change={change} />
			</h3>
			<AnchorPills anchors={decision.anchors} />
			<Tests tests={decision.tests} />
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

/** Test pills, or a muted, non-clickable "no tests" pill. */
function Tests({ tests }: { tests: string[] }) {
	if (tests.length > 0) return <AnchorPills anchors={tests} test />;
	return (
		<div class="pills">
			<span class="pill test none">
				<Icon name="beaker" />
				<span class="pill-label">no tests</span>
			</span>
		</div>
	);
}
