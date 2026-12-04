import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "vite";
import { expect, it } from "vitest";

const bundle = "plugin/skills/walkthrough/check.mjs";
const fixture =
	"src/core/walkthrough/__test__/fixtures/2-feat-team-artifacts.md";

function check(path: string): { code: number; out: string } {
	try {
		return {
			code: 0,
			out: execFileSync("node", [bundle, path], {
				encoding: "utf8",
				stdio: "pipe",
			}),
		};
	} catch (e) {
		const err = e as { status: number; stderr: string };
		return { code: err.status, out: err.stderr };
	}
}

it("committed bundle matches a fresh build of the parser", async () => {
	const outDir = mkdtempSync(join(tmpdir(), "ariad-check-"));
	await build({
		configFile: "vite.check.config.mts",
		logLevel: "silent",
		build: { outDir },
	});
	expect(readFileSync(bundle, "utf8"), "run `npm run build:check`").toBe(
		readFileSync(join(outDir, "check.mjs"), "utf8"),
	);
}, 30_000);

it("prints ok for a valid walkthrough", () => {
	expect(check(fixture)).toEqual({ code: 0, out: "ok\n" });
});

it("reports the failing line as path:line: message", () => {
	const broken = join(mkdtempSync(join(tmpdir(), "ariad-check-")), "w.md");
	writeFileSync(
		broken,
		readFileSync(fixture, "utf8").replace(
			/^- Context: .*$/m,
			"- Context: bogus",
		),
	);
	const { code, out } = check(broken);
	expect(code).toBe(1);
	expect(out).toMatch(new RegExp(`^${broken}:\\d+: Context must be one of`));
});
