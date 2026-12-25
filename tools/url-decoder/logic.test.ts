import { describe, expect, it } from "vitest";
import { INPUT_LIMITS } from "@/lib/input-limits";
import { decodeUrl } from "./logic";
describe("decodeUrl", () => {
  it("decodes URL components", () => expect(decodeUrl("hello%20world%3F")).toEqual({ ok: true, output: "hello world?" }));
  it("rejects malformed escapes", () => expect(decodeUrl("%ZZ").ok).toBe(false));
  it("rejects oversized input", () => expect(decodeUrl("a".repeat(INPUT_LIMITS.urlDecode + 1)).ok).toBe(false));
});
