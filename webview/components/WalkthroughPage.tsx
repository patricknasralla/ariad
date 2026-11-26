import type { HostMessage } from "../../src/shared/messages";
import { post } from "../vscode";
import { Stop } from "./Stop";
import { Summary } from "./Summary";

type Props = Extract<HostMessage, { type: "walkthrough" }>;

export function WalkthroughPage({ model, page }: Props) {
	const last = model.stops.length;
	const stop = model.stops[page - 1];
	return (
		<div class="walkthrough">
			<header>
				<button
					type="button"
					class="icon"
					title="Back"
					disabled={page === 0}
					onClick={() => post({ type: "page", page: page - 1 })}
				>
					‹
				</button>
				<span class="position">
					{page === 0 ? "Summary" : `Stop ${page}`} · {page}/{last}
				</span>
				<button
					type="button"
					class="icon"
					title="Forward"
					disabled={page === last}
					onClick={() => post({ type: "page", page: page + 1 })}
				>
					›
				</button>
				<button
					type="button"
					class="icon close"
					title="Close"
					onClick={() => post({ type: "close" })}
				>
					✕
				</button>
			</header>
			{stop ? <Stop stop={stop} /> : <Summary model={model} />}
		</div>
	);
}
