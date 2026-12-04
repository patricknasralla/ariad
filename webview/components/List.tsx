import type { HostMessage, ListRow } from "../../src/shared/messages";
import { post } from "../vscode";
import { IconButton } from "./Icon";

type Props = Extract<HostMessage, { type: "list" }>;

const BADGES = { emitted: "Emitted", updated: "Updated" } as const;

export function List({ branch, prs, tasks }: Props) {
	const name = branch ?? "No branch";
	return (
		<div class="list">
			<header>
				<span class="branch" title={name}>
					{name}
				</span>
				<IconButton
					icon="refresh"
					title="Refresh"
					onClick={() => post({ type: "refresh" })}
				/>
				<IconButton
					icon="go-to-file"
					title="Open…"
					onClick={() => post({ type: "openPicker" })}
				/>
			</header>
			{prs.length === 0 && tasks.length === 0 && (
				<p class="empty">
					No walkthroughs on this branch.{" "}
					<button
						type="button"
						class="link"
						onClick={() => post({ type: "openPicker" })}
					>
						Open…
					</button>
				</p>
			)}
			<Section
				title="PR walkthroughs"
				rows={prs.map((path) => ({ path, badge: undefined }))}
			/>
			<Section title="Task walkthroughs" rows={tasks} />
		</div>
	);
}

function Section({ title, rows }: { title: string; rows: ListRow[] }) {
	if (rows.length === 0) return null;
	return (
		<section>
			<h2>{title}</h2>
			<ul>
				{rows.map(({ path, badge }) => (
					<li key={path}>
						<button
							type="button"
							class="entry"
							title={path}
							onClick={() => post({ type: "open", path })}
						>
							<span class="name">
								{path.slice(path.lastIndexOf("/") + 1, -".md".length)}
							</span>
							{badge && <span class="marker">{BADGES[badge]}</span>}
						</button>
					</li>
				))}
			</ul>
		</section>
	);
}
