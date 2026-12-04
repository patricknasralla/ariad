import { parseAnchor } from "../../../src/core/anchor";
import { post } from "../../vscode";
import { Icon } from "../Icon";

/** An anchor as a clickable pill: icon, then symbol and dimmed basename, or the basename alone. */
export function AnchorPill({
	anchor,
	test,
}: {
	anchor: string;
	test?: boolean;
}) {
	const { path, symbol, removed } = parseAnchor(anchor);
	const file = path.slice(path.lastIndexOf("/") + 1) || path;
	const classes = ["pill", test && "test", removed && "removed"];
	return (
		<button
			type="button"
			class={classes.filter(Boolean).join(" ")}
			title={anchor}
			onClick={() => post({ type: "anchor", anchor })}
		>
			<Icon name={pillIcon(symbol, removed, test)} />
			<span class="pill-label">
				{symbol ? (
					<>
						{symbol} <span class="pill-file">{file}</span>
					</>
				) : (
					file
				)}
			</span>
		</button>
	);
}

/** Tests keep `beaker` even when removed. */
function pillIcon(
	symbol: string | undefined,
	removed: boolean,
	test: boolean | undefined,
): string {
	if (test) return "beaker";
	if (removed) return "diff-removed";
	if (symbol) return "code";
	return "file";
}

export function AnchorPills({
	anchors,
	test,
}: {
	anchors: string[];
	test?: boolean;
}) {
	return (
		<div class="pills">
			{anchors.map((a) => (
				<AnchorPill key={a} anchor={a} test={test} />
			))}
		</div>
	);
}
