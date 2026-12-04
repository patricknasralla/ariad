import mermaid from "mermaid";
import { useEffect, useRef, useState } from "preact/hooks";
import type { Diagram } from "../../src/core/walkthrough/model";
import { post } from "../vscode";

let renderCount = 0;

/** A click on a rendered node whose label is one of `diagram.nodes` posts `node`; a render failure posts `mermaidError`. */
export function Mermaid({ diagram }: { diagram: Diagram }) {
	const ref = useRef<HTMLDivElement>(null);
	const theme = useThemeKind();

	useEffect(() => {
		let cancelled = false;
		const id = `mermaid-${++renderCount}`;
		mermaid.initialize({
			startOnLoad: false,
			theme: theme === "light" ? "default" : "dark",
			// Throw instead of drawing an error diagram, and clean up the temp element.
			suppressErrorRendering: true,
			// Already the default; pinned so walkthrough diagrams can't add HTML labels or click scripts.
			securityLevel: "strict",
			// Mermaid 12's default `neo` look adds a drop shadow (a glow on the panel) and gradient node borders.
			// Borders take the theme's own arrow colour instead.
			themeVariables: {
				dropShadow: "none",
				useGradient: false,
				nodeBorder: theme === "light" ? "#333333" : "lightgrey",
			},
			// Natural size, scrolling sideways, instead of shrinking wide diagrams to unreadable text.
			flowchart: { useMaxWidth: false },
		});
		// The core parser owns the label grammar; match rendered labels against its nodes.
		const nodes = new Map(
			diagram.nodes.map((n) => [`[${n.stop}] ${n.anchor}`, n]),
		);
		mermaid.render(id, diagram.source).then(
			({ svg }) => {
				const container = ref.current;
				if (cancelled || !container) return;
				container.innerHTML = svg;
				// Strict mode still renders `click X href "https://…"` as a link; unwrap it so diagrams can't link out.
				for (const link of container.querySelectorAll("a")) {
					link.replaceWith(...link.childNodes);
				}
				for (const element of container.querySelectorAll("g.node")) {
					const node = nodes.get(element.textContent?.trim() ?? "");
					if (!node) continue;
					element.classList.add("clickable");
					element.addEventListener("click", () => {
						// Listeners outlive a freeze, which only re-renders the enclosing fieldset.
						if (container.closest("fieldset:disabled")) return;
						post({ type: "node", stop: node.stop, anchor: node.anchor });
					});
				}
			},
			(e: unknown) => {
				if (cancelled) return;
				post({
					type: "mermaidError",
					message: e instanceof Error ? e.message : String(e),
				});
			},
		);
		return () => {
			cancelled = true;
		};
		// The host re-sends the model on every refresh, so key on `source`: `nodes` derive from it.
	}, [diagram.source, theme]);

	return <div class="diagram" ref={ref} />;
}

/** VS Code puts the theme *kind* on `<body>` (`vscode-light`, `vscode-dark`, `vscode-high-contrast`, `vscode-high-contrast-light`), not the theme name, and swaps it on theme change. */
function useThemeKind(): "light" | "dark" {
	const read = (): "light" | "dark" =>
		document.body.classList.contains("vscode-light") ||
		document.body.classList.contains("vscode-high-contrast-light")
			? "light"
			: "dark";
	const [kind, setKind] = useState(read);
	useEffect(() => {
		const observer = new MutationObserver(() => setKind(read()));
		observer.observe(document.body, {
			attributes: true,
			attributeFilter: ["class"],
		});
		return () => observer.disconnect();
	}, []);
	return kind;
}
