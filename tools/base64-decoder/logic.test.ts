import { describe, expect, it } from "vitest";
import { INPUT_LIMITS } from "@/lib/input-limits";
import { decodeBase64 } from "./logic";
describe("decodeBase64", () => {
  it("decodes Unicode text", () => expect(decodeBase64("SGVsbG8sIPCfjI0=")).toEqual({ ok: true, output: "Hello, 🌍" }));
  it("rejects invalid input", () => expect(decodeBase64("not base64!").ok).toBe(false));
  it("rejects oversized input", () => expect(decodeBase64("A".repeat(INPUT_LIMITS.base64Decode + 1)).ok).toBe(false));
});
