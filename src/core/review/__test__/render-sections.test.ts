import { describe, expect, test } from "vitest";
import { fence } from "../render-sections";

describe("fence", () => {
	test("outgrows the longest backtick run", () => {
		expect(fence("a ``` b `` c")).toBe("````");
		expect(fence("`x`")).toBe("```");
	});
});
