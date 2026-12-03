import { builtinModules } from "node:module";
import { defineConfig } from "vite";

// The walkthrough parser as a standalone script for the plugin, committed so plugin installs need no build.
export default defineConfig({
	build: {
		outDir: "plugin/skills/walkthrough",
		emptyOutDir: false,
		target: "node22",
		minify: false,
		lib: {
			entry: "src/cli/check-walkthrough.ts",
			formats: ["es"],
			fileName: () => "check.mjs",
		},
		rollupOptions: {
			external: [...builtinModules, ...builtinModules.map((m) => `node:${m}`)],
		},
	},
});
