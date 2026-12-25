import { describe, expect, it } from "vitest";
import { INPUT_LIMITS, JSON_MAX_DEPTH } from "@/lib/input-limits";
import { minifyJson } from "./logic";

describe("minifyJson", () => {
  it("removes insignificant whitespace", () => expect(minifyJson('{\n  "name": "Ada"\n}')).toEqual({ ok: true, output: '{"name":"Ada"}' }));
  it("rejects empty input", () => expect(minifyJson(" ")).toEqual({ ok: false, error: "Paste JSON to minify it." }));
  it("rejects invalid JSON", () => expect(minifyJson("{name: 'Ada'}").ok).toBe(false));
  it("rejects oversized and deeply nested JSON", () => {
    expect(minifyJson(" ".repeat(INPUT_LIMITS.json + 1)).ok).toBe(false);
    expect(minifyJson("[".repeat(JSON_MAX_DEPTH.general) + "]".repeat(JSON_MAX_DEPTH.general)).ok).toBe(true);
    expect(minifyJson("[".repeat(JSON_MAX_DEPTH.general + 1) + "]".repeat(JSON_MAX_DEPTH.general + 1)).ok).toBe(false);
  });
});
