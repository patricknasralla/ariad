import { useEffect, useRef } from "preact/hooks";
import type { Footer as Props } from "../../src/shared/messages";
import { post } from "../vscode";

const BUTTONS = {
	task: {
		primary: { label: "Emit", type: "emit" },
		secondary: { label: "Restore", type: "restore" },
	},
	pr: {
		primary: { label: "To Clipboard", type: "copy" },
		secondary: { label: "Clear", type: "clear" },
	},
} as const;

export function Footer({
	mode,
	general,
	canEmit,
	canRestore,
	canClear,
	frozen,
}: Props & { frozen: boolean }) {
	const text = useRef<HTMLTextAreaElement>(null);
	// Uncontrolled, so a host update that lags behind typing can't overwrite it;
	// a value set by the host (e.g. a restore) applies unless the developer is typing.
	useEffect(() => {
		const area = text.current;
		if (area && document.activeElement !== area) area.value = general;
	}, [general]);
	const { primary, secondary } = BUTTONS[mode];
	const canSecondary = mode === "task" ? canRestore : canClear;
	return (
		<footer class="footer">
			<textarea
				ref={text}
				placeholder="General comment"
				disabled={frozen}
				onInput={(e) => post({ type: "general", text: e.currentTarget.value })}
			/>
			<div class="buttons">
				<button
					type="button"
					class="primary"
					disabled={frozen || !canEmit}
					onClick={() => post({ type: primary.type })}
				>
					{primary.label}
				</button>
				<button
					type="button"
					class="secondary"
					disabled={frozen || !canSecondary}
					onClick={() => post({ type: secondary.type })}
				>
					{secondary.label}
				</button>
			</div>
		</footer>
	);
}
