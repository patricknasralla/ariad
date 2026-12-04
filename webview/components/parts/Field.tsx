import type { ComponentChildren } from "preact";

export function Field({
	label,
	children,
}: {
	label: string;
	children: ComponentChildren;
}) {
	return (
		<p class="field">
			<span class="label">{label}:</span> {children}
		</p>
	);
}
