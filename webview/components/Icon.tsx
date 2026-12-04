/** A codicon by name, e.g. `chevron-left`. */
export function Icon({ name }: { name: string }) {
	return <span class={`codicon codicon-${name}`} aria-hidden="true" />;
}

/** An icon-only button; `title` is also its accessible name. */
export function IconButton({
	icon,
	title,
	disabled,
	onClick,
}: {
	icon: string;
	title: string;
	disabled?: boolean;
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			class="icon"
			title={title}
			aria-label={title}
			disabled={disabled}
			onClick={onClick}
		>
			<Icon name={icon} />
		</button>
	);
}
