import { INPUT_LIMITS, checkInputSize } from "@/lib/input-limits";

export type Base64Result = { ok: true; output: string } | { ok: false; error: string };

const CHUNK_SIZE = 8192;

export function encodeBase64(input: string): Base64Result {
  const sizeError = checkInputSize(input, INPUT_LIMITS.base64Encode);
  if (sizeError) return { ok: false, error: sizeError };
  try {
    const bytes = new TextEncoder().encode(input);
    const chunks: string[] = [];
    for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
      chunks.push(String.fromCharCode(...bytes.subarray(i, i + CHUNK_SIZE)));
    }
    return { ok: true, output: btoa(chunks.join("")) };
  } catch { return { ok: false, error: "Unable to encode this input as Base64." }; }
}
