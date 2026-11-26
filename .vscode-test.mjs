import { execSync } from "node:child_process";
import { defineConfig } from "@vscode/test-cli";

// Build so `npx vscode-test` alone tests the current source.
execSync("npm run build && npx tsc -p tsconfig.test.json", {
	stdio: "inherit",
});

export default defineConfig({
	files: "out/test/extension/**/*.test.js",
	workspaceFolder: ".",
	mocha: { timeout: 20000 },
});
