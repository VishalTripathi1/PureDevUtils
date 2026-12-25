import { describe, expect, it } from "vitest";
import { INPUT_LIMITS, JSON_MAX_DEPTH } from "@/lib/input-limits";
import { validateJson } from "./logic";

describe("validateJson", () => {
  it("accepts valid JSON", () => expect(validateJson('{"valid":true}')).toEqual({ valid: true }));
  it("rejects empty input", () => expect(validateJson(" ")).toEqual({ valid: false, error: "Paste JSON to validate it." }));
  it("rejects invalid JSON", () => expect(validateJson('{"valid":}').valid).toBe(false));
  it("rejects oversized and deeply nested JSON", () => {
    expect(validateJson(" ".repeat(INPUT_LIMITS.json + 1)).valid).toBe(false);
    expect(validateJson("[".repeat(JSON_MAX_DEPTH.general) + "]".repeat(JSON_MAX_DEPTH.general)).valid).toBe(true);
    expect(validateJson("[".repeat(JSON_MAX_DEPTH.general + 1) + "]".repeat(JSON_MAX_DEPTH.general + 1)).valid).toBe(false);
  });
});
