
import {
  INPUT_LIMITS,
  JSON_MAX_DEPTH,
  checkInputSize,
  checkJsonDepth,
} from "@/lib/input-limits";

export type JwtResult =
  | { ok: true; header: string; payload: string }
  | { ok: false; error: string };

const BASE64URL_SEGMENT = /^[A-Za-z0-9_-]+$/;

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function decodeJsonObjectSegment(
  segment: string,
  label: "header" | "payload",
): string {
  if (!BASE64URL_SEGMENT.test(segment) || segment.length % 4 === 1) {
    throw new Error(`The JWT ${label} is not valid Base64URL text.`);
  }

  const normalized = segment
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .padEnd(Math.ceil(segment.length / 4) * 4, "=");

  let text: string;

  try {
    const binary = atob(normalized);
    const bytes = Uint8Array.from(binary, (character) =>
      character.charCodeAt(0),
    );

    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error(
      `The JWT ${label} is not valid UTF-8 Base64URL text.`,
    );
  }

  const depthError = checkJsonDepth(text, JSON_MAX_DEPTH.general);

  if (depthError) {
    throw new Error(
      `The JWT ${label} exceeds the maximum JSON nesting depth of ${JSON_MAX_DEPTH.general} levels.`,
    );
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`The JWT ${label} is not valid JSON.`);
  }

  if (!isJsonObject(parsed)) {
    throw new Error(`The JWT ${label} must decode to a JSON object.`);
  }

  return JSON.stringify(parsed, null, 2);
}

export function decodeJwt(input: string): JwtResult {
  const trimmed = input.trim();

  if (!trimmed) {
    return {
      ok: false,
      error: "Paste a JWT to decode its header and payload.",
    };
  }

  const sizeError = checkInputSize(
    trimmed,
    INPUT_LIMITS.jwt,
    "JWT input",
  );

  if (sizeError) {
    return { ok: false, error: sizeError };
  }

  const parts = trimmed.split(".");

  if (parts.length !== 3 || parts.some((part) => !part)) {
    return {
      ok: false,
      error:
        "A JWT must contain header, payload, and signature sections separated by two dots.",
    };
  }

  if (
    !BASE64URL_SEGMENT.test(parts[2]) ||
    parts[2].length % 4 === 1
  ) {
    return {
      ok: false,
      error: "The JWT signature section contains invalid Base64URL text.",
    };
  }

  try {
    return {
      ok: true,
      header: decodeJsonObjectSegment(parts[0], "header"),
      payload: decodeJsonObjectSegment(parts[1], "payload"),
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "The JWT header or payload is not valid Base64URL JSON.",
    };
  }
}
