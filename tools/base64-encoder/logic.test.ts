import { describe, expect, it } from "vitest";
import { INPUT_LIMITS } from "@/lib/input-limits";
import { encodeBase64 } from "./logic";
import { decodeBase64 } from "../base64-decoder/logic";
describe("encodeBase64", () => {
  it("encodes Unicode text", () => expect(encodeBase64("Hello, 🌍")).toEqual({ ok: true, output: "SGVsbG8sIPCfjI0=" }));
  it("chunk-encodes multi-KB input cleanly", () => {
    const text = "héllo!".repeat(3000);
    const encoded = encodeBase64(text);
    expect(encoded.ok).toBe(true);
    if (encoded.ok) expect(decodeBase64(encoded.output)).toEqual({ ok: true, output: text });
  });
  it("rejects oversized input", () => expect(encodeBase64("a".repeat(INPUT_LIMITS.base64Encode + 1)).ok).toBe(false));
});
