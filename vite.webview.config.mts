import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

export default defineConfig({
	plugins: [preact()],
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
