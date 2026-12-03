import { readFileSync } from "node:fs";
import {
	parseWalkthrough,
	WalkthroughParseError,
} from "../core/walkthrough/parse";

// Bundled to plugin/skills/walkthrough/check.mjs so skills can run the extension's parser.
const path = process.argv[2];
if (!path) {
	console.error("usage: node check.mjs <walkthrough.md>");
	process.exit(2);
}
try {
	parseWalkthrough(readFileSync(path, "utf8"));
	console.log("ok");
} catch (e) {
	if (!(e instanceof WalkthroughParseError)) throw e;
	console.error(`${path}:${e.line}: ${e.message}`);
	process.exit(1);
}
