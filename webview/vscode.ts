import type { WebviewMessage } from "../src/shared/messages";

declare function acquireVsCodeApi(): {
	postMessage(message: WebviewMessage): void;
};

const api = acquireVsCodeApi();

export const post = (message: WebviewMessage): void => api.postMessage(message);
