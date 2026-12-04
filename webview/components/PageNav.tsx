import { post } from "../vscode";
import { Icon, IconButton } from "./Icon";

/** The bottom of each page: back and summary on stops, then `next stop`, disabled on the last. */
export function PageNav({ page, last }: { page: number; last: number }) {
	return (
		<nav class="page-nav">
			{page > 0 && (
				<>
					<IconButton
						icon="chevron-left"
						title="Back"
						onClick={() => post({ type: "page", page: page - 1 })}
					/>
					<IconButton
						icon="reply"
						title="Summary"
						onClick={() => post({ type: "page", page: 0 })}
					/>
				</>
			)}
			<button
				type="button"
				class="secondary next"
				disabled={page === last}
				onClick={() => post({ type: "page", page: page + 1 })}
			>
				next stop <Icon name="chevron-right" />
			</button>
		</nav>
	);
}
