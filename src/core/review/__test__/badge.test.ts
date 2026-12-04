import { describe, expect, it } from "vitest";
import { badge } from "../badge";

const baseline = { summary: "a", "stop-1": "b" };

describe("badge", () => {
	it("is emitted when the walkthrough matches its baseline", () => {
		expect(badge(baseline, { ...baseline })).toBe("emitted");
	});

	it("is updated when a section changed or was added", () => {
		expect(badge(baseline, { ...baseline, summary: "x" })).toBe("updated");
		expect(badge(baseline, { ...baseline, "stop-2": "c" })).toBe("updated");
	});

	it("is emitted when the baseline is missing or the walkthrough doesn't parse", () => {
		expect(badge(undefined, baseline)).toBe("emitted");
		expect(badge(baseline, undefined)).toBe("emitted");
	});
});
