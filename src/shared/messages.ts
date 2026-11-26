import type { WalkthroughList } from "../core/discovery";

export type HostMessage = {
	type: "list";
	branch: string | undefined;
} & WalkthroughList;

export type WebviewMessage =
	| { type: "ready" }
	| { type: "open"; path: string }
	| { type: "openPicker" }
	| { type: "refresh" };
