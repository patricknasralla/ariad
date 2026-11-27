import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [preact()],
	// Lazy Mermaid chunks must load relative to index.js, not the webview origin root.
	base: "./",
	build: {
		outDir: "dist/webview",
		rollupOptions: {
			input: "webview/main.tsx",
			output: {
				entryFileNames: "index.js",
				assetFileNames: "index[extname]",
			},
		},
	},
});
