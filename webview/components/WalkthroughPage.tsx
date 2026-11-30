import type { HostMessage } from "../../src/shared/messages";
import { post } from "../vscode";
import { Footer } from "./Footer";
import { Stop } from "./Stop";
import { Summary } from "./Summary";

type Props = Extract<HostMessage, { type: "walkthrough" }>;

export function WalkthroughPage({
	model,
	page,
	frozen,
	diff,
	footer,
	changes,
}: Props) {
	const last = model.stops.length;
	const stop = model.stops[page - 1];
	return (
		<div class="walkthrough">
			<header>
				<button
					type="button"
					class="icon"
					title="Back"
					disabled={frozen || page === 0}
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
					disabled={frozen || page === last}
					onClick={() => post({ type: "page", page: page + 1 })}
				>
					›
				</button>
				<button
					type="button"
					class={diff ? "toggle on" : "toggle"}
					title="Ariad: diff the editor's file against the walkthrough's Base"
					aria-pressed={diff}
					disabled={frozen}
					onClick={() => post({ type: "diff", on: !diff })}
				>
					Diff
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
			<div class="content">
				{frozen && (
					<p class="frozen" role="alert">
						Frozen: the branch changed or the walkthrough file is gone. Switch
						back or restore the file to continue, or Close.
					</p>
				)}
				{/* A disabled fieldset disables every button inside; Mermaid checks it on click. */}
				<fieldset disabled={frozen}>
					{stop ? (
						<Stop stop={stop} changes={changes} />
					) : (
						<Summary model={model} changes={changes} />
					)}
				</fieldset>
			</div>
			<Footer {...footer} frozen={frozen} />
		</div>
	);
}
