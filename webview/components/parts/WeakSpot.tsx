import type { WeakSpot as WeakSpotModel } from "../../../src/core/walkthrough/model";
import type { ChangeKind } from "../../../src/core/walkthrough/sections";
import { AnchorPills } from "./AnchorPill";
import { Field } from "./Field";
import { Marker } from "./Marker";
import { Prose } from "./Prose";

export function WeakSpot({
	weakSpot,
	change,
}: {
	weakSpot: WeakSpotModel;
	change?: ChangeKind;
}) {
	return (
		<section class="card">
			<h3>
				{weakSpot.id}: <Prose markdown={weakSpot.title} />
				<Marker change={change} />
			</h3>
			<AnchorPills anchors={weakSpot.anchors} />
			<Field label="Detail">
				<Prose markdown={weakSpot.detail} />
			</Field>
		</section>
	);
}
