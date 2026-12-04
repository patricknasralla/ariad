import { useEffect, useRef } from "preact/hooks";
import type { HostMessage } from "../../src/shared/messages";
import { post } from "../vscode";
import { Footer } from "./Footer";
import { Icon, IconButton } from "./Icon";
import { PageNav } from "./PageNav";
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
	const content = useRef<HTMLDivElement>(null);
	// Every page change, from any control, starts at the top.
	useEffect(() => {
		if (content.current) content.current.scrollTop = 0;
	}, [page]);
	return (
		<div class="walkthrough">
			<header>
				<IconButton
					icon="chevron-left"
					title="Back"
					disabled={frozen || page === 0}
					onClick={() => post({ type: "page", page: page - 1 })}
				/>
				<IconButton
					icon="reply"
					title="Summary"
					disabled={frozen || page === 0}
					onClick={() => post({ type: "page", page: 0 })}
				/>
				<button
					type="button"
					class="position"
					title="Go to page"
					disabled={frozen}
					onClick={() => post({ type: "jump" })}
				>
					{page === 0 ? "Summary" : `Stop ${page}`} · {page}/{last}{" "}
					<Icon name="chevron-down" />
				</button>
				<IconButton
					icon="chevron-right"
					title="Forward"
					disabled={frozen || page === last}
					onClick={() => post({ type: "page", page: page + 1 })}
				/>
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
				<IconButton
					icon="close"
					title="Close"
					onClick={() => post({ type: "close" })}
				/>
			</header>
			<div class="content" ref={content}>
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
					<PageNav page={page} last={last} />
				</fieldset>
			</div>
			<Footer {...footer} frozen={frozen} />
		</div>
	);
}
