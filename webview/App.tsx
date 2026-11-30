import { useEffect, useState } from "preact/hooks";
import type { HostMessage } from "../src/shared/messages";
import { List } from "./components/List";
import { WalkthroughPage } from "./components/WalkthroughPage";
import { post } from "./vscode";

export function App() {
	const [state, setState] = useState<HostMessage | undefined>();

	useEffect(() => {
		const listener = (event: MessageEvent<HostMessage>) => setState(event.data);
		window.addEventListener("message", listener);
		post({ type: "ready" });
		return () => window.removeEventListener("message", listener);
	}, []);

	if (!state) return null;
	if (state.type === "walkthrough") return <WalkthroughPage {...state} />;
	return <List {...state} />;
}
