import type { WalkthroughList } from "../core/discovery";
import type { Walkthrough } from "../core/walkthrough/model";
import type { Changes } from "../core/walkthrough/sections";

export type HostMessage =
	| ({ type: "list"; branch: string | undefined } & WalkthroughList)
	| {
			type: "walkthrough";
			model: Walkthrough;
			page: number;
			frozen: boolean;
			diff: boolean;
			footer: Footer;
			/** Section key → marker, against the last Emit or To Clipboard. */
			changes: Changes;
	  };

/** `canEmit` enables the primary button: Emit (task) or To Clipboard (PR). */
export interface Footer {
	mode: Walkthrough["mode"];
	general: string;
	canEmit: boolean;
	canRestore: boolean;
	canClear: boolean;
}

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
	| { type: "copy" }
	| { type: "clear" }
	| { type: "page"; page: number }
	| { type: "anchor"; anchor: string }
	| { type: "node"; stop: number; anchor: string }
	| { type: "mermaidError"; message: string }
	| { type: "copyCode"; text: string };
