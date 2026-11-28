import { useEffect, useRef } from "preact/hooks";
import { post } from "../vscode";

interface Props {
	general: string;
	frozen: boolean;
}

export function Footer({ general, frozen }: Props) {
	const text = useRef<HTMLTextAreaElement>(null);
	// Uncontrolled, so a host update that lags behind typing can't overwrite it;
	// a value set by the host (e.g. a restore) applies unless the developer is typing.
	useEffect(() => {
		const area = text.current;
		if (area && document.activeElement !== area) area.value = general;
	}, [general]);
	return (
		<footer class="footer">
			<textarea
				ref={text}
				placeholder="General comment"
				disabled={frozen}
				onInput={(e) => post({ type: "general", text: e.currentTarget.value })}
			/>
			<div class="buttons">
				<button type="button" class="primary" disabled>
					Emit
				</button>
				<button type="button" class="secondary" disabled>
					Restore
				</button>
			</div>
		</footer>
	);
}
