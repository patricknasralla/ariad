import type { HostMessage } from "../../src/shared/messages";
import { post } from "../vscode";

type Props = Extract<HostMessage, { type: "list" }>;

export function List({ branch, prs, tasks }: Props) {
	return (
		<div class="list">
			<header>
				<span class="branch">{branch ?? "No branch"}</span>
				<button
					type="button"
					class="icon"
					title="Refresh"
					onClick={() => post({ type: "refresh" })}
				>
					↻
				</button>
			</header>
			<Section title="PR walkthroughs" paths={prs} />
			<Section title="Task walkthroughs" paths={tasks} />
			<button
				type="button"
				class="primary"
				onClick={() => post({ type: "openPicker" })}
			>
				Open…
			</button>
		</div>
	);
}

function Section({ title, paths }: { title: string; paths: string[] }) {
	if (paths.length === 0) return null;
	return (
		<section>
			<h2>{title}</h2>
			<ul>
				{paths.map((path) => (
					<li key={path}>
						<button
							type="button"
							class="entry"
							title={path}
							onClick={() => post({ type: "open", path })}
						>
							{path.slice(path.lastIndexOf("/") + 1, -".md".length)}
						</button>
					</li>
				))}
			</ul>
		</section>
	);
}
