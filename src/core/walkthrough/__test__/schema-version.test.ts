import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { SCHEMA_MAJOR } from "../parse";

it("reads the schema major that the walkthrough skill writes", () => {
	const format = readFileSync(
		join(__dirname, "../../../../plugin/skills/walkthrough/format.md"),
		"utf8",
	);
	const major = format.match(/^- Version: (\d+)\.\d+$/m)?.[1];
	expect(major).toBeDefined();
	expect(Number(major)).toBe(SCHEMA_MAJOR);
});
