import type { WalkthroughList } from "../core/discovery";
import type { Walkthrough } from "../core/walkthrough/model";

export type HostMessage =
	| ({ type: "list"; branch: string | undefined } & WalkthroughList)
	| {
			type: "walkthrough";
			model: Walkthrough;
			page: number;
			frozen: boolean;
			diff: boolean;
			footer: { general: string; canEmit: boolean; canRestore: boolean };
	  };

export type WebviewMessage =
	| { type: "ready" }
	| { type: "open"; path: string }
	| { type: "openPicker" }
	| { type: "refresh" }
	| { type: "close" }
	| { type: "diff"; on: boolean }
	| { type: "general"; text: string }
	| { type: "emit" }
	| { type: "restore" }
	| { type: "page"; page: number }
	| { type: "anchor"; anchor: string }
	| { type: "node"; stop: number; anchor: string }
	| { type: "mermaidError"; message: string };
