import { describe, expect, it } from "vitest";
import { INPUT_LIMITS, JSON_MAX_DEPTH } from "@/lib/input-limits";
import { decodeJwt } from "./logic";

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJuYW1lIjoiQWRhIn0.c2ln";

function b64url(value: string) {
  return Buffer.from(value, "utf8").toString("base64url");
}

describe("decodeJwt", () => {
  it("decodes header and payload", () => {
    expect(decodeJwt(token)).toEqual({
      ok: true,
      header: '{\n  "alg": "HS256",\n  "typ": "JWT"\n}',
      payload: '{\n  "sub": "123",\n  "name": "Ada"\n}',
    });
  });

  it("decodes the UI example JWT", () => {
    expect(
      decodeJwt(
        "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjMiLCJuYW1lIjoiQWRhIn0.c2lnbmF0dXJl",
      ),
    ).toEqual({
      ok: true,
      header: '{\n  "alg": "HS256",\n  "typ": "JWT"\n}',
      payload: '{\n  "sub": "123",\n  "name": "Ada"\n}',
    });
  });

  it("handles Base64URL - and _ characters in payload", () => {
    const t = `${b64url('{"alg":"HS256"}')}.${b64url('{"data":"subjects?_d"}')}.sig_nature-1`;
    const result = decodeJwt(t);
    expect(result.ok).toBe(true);
    if (result.ok) expect(JSON.parse(result.payload)).toEqual({ data: "subjects?_d" });
  });

  it("rejects empty, oversized, and structurally invalid JWTs", () => {
    expect(decodeJwt("   ").ok).toBe(false);
    expect(decodeJwt("a.b").ok).toBe(false);
    expect(decodeJwt("a.b.c.d").ok).toBe(false);
    expect(decodeJwt("a..c").ok).toBe(false);
    expect(decodeJwt("a".repeat(INPUT_LIMITS.jwt + 1)).ok).toBe(false);
  });

  it("rejects oversized input caused by whitespace surrounding a valid JWT", () => {
    const validJwt = `${b64url('{"alg":"HS256","typ":"JWT"}')}.${b64url('{"sub":"123","name":"Ada"}')}.c2lnbmF0dXJl`;
    const padded = " ".repeat(INPUT_LIMITS.jwt) + validJwt + " ".repeat(10);
    const result = decodeJwt(padded);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("64,000-character limit");
    }
  });

  it("rejects non-Base64URL characters, padding, and invalid segment lengths", () => {
    expect(decodeJwt(`${b64url("{}")}+.${b64url("{}")}.sig`).ok).toBe(false);
    expect(decodeJwt(`${b64url("{}")}=.${b64url("{}")}.sig`).ok).toBe(false);
    expect(decodeJwt(`a.${b64url("{}")}.sig`).ok).toBe(false);
    expect(decodeJwt(`${b64url("{}")}.${b64url("{}")}.bad sig!`).ok).toBe(false);
  });

  it("rejects a signature segment whose length modulo 4 equals 1", () => {
    const result = decodeJwt(
      `${b64url('{"alg":"HS256","typ":"JWT"}')}.${b64url('{"sub":"123","name":"Ada"}')}.a`,
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toContain("invalid Base64URL text");
    }
  });

  it("rejects invalid UTF-8, invalid JSON, non-object JSON, and deeply nested payloads", () => {
    const badUtf8 = Buffer.from([0xff, 0xfe]).toString("base64url");
    expect(decodeJwt(`${badUtf8}.${b64url("{}")}.sig`).ok).toBe(false);
    expect(decodeJwt(`${b64url("not-json")}.${b64url("{}")}.sig`).ok).toBe(false);
    expect(decodeJwt(`${b64url("[]")}.${b64url("{}")}.sig`).ok).toBe(false);
    expect(decodeJwt(`${b64url("{}")}.${b64url('"hello"')}.sig`).ok).toBe(false);
    expect(decodeJwt(`${b64url("{}")}.${b64url("123")}.sig`).ok).toBe(false);
    expect(decodeJwt(`${b64url("{}")}.${b64url("null")}.sig`).ok).toBe(false);

    const deep = '{"a":' + "[".repeat(JSON_MAX_DEPTH.general) + "]".repeat(JSON_MAX_DEPTH.general) + "}";
    expect(decodeJwt(`${b64url('{"alg":"HS256"}')}.${b64url(deep)}.sig`).ok).toBe(false);
  });
});
