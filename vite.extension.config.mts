import { builtinModules } from "node:module";
import { defineConfig } from "vite";

export default defineConfig({
	build: {
		outDir: "dist",
		emptyOutDir: false,
		target: "node22",
		sourcemap: true,
		lib: {
			entry: "src/extension/extension.ts",
			formats: ["cjs"],
			fileName: () => "extension.js",
		},
		rollupOptions: {
			external: [
				"vscode",
				...builtinModules,
				...builtinModules.map((m) => `node:${m}`),
			],
		},
	},
});
