import { INPUT_LIMITS, JSON_MAX_DEPTH, validateJsonLimits } from "@/lib/input-limits";

export type ConvertResult = { ok: true; output: string } | { ok: false; error: string };

function scalar(value: string | number | boolean | null) {
  if (value === null) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  return String(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isEmptyContainer(value: unknown) {
  return Array.isArray(value) ? value.length === 0 : isRecord(value) && Object.keys(value).length === 0;
}

function inlineValue(value: unknown) {
  if (Array.isArray(value) && value.length === 0) return "[]";
  if (isRecord(value) && Object.keys(value).length === 0) return "{}";
  return scalar(value as string | number | boolean | null);
}

function yamlKey(key: string) {
  const reserved = /^(?:null|true|false|yes|no|on|off|~)$/i.test(key);
  const numeric = key.trim() !== "" && Number.isFinite(Number(key));
  return /^[A-Za-z_][\w-]*$/.test(key) && !reserved && !numeric
    ? key
    : JSON.stringify(key);
}

function toYaml(value: unknown, depth = 0): string {
  const indent = "  ".repeat(depth);

  if (Array.isArray(value)) {
    if (value.length === 0) return indent + "[]";
    return value.map((item) => {
      if (item !== null && typeof item === "object" && !isEmptyContainer(item)) {
        return indent + "-\n" + toYaml(item, depth + 1);
      }
      return indent + "- " + inlineValue(item);
    }).join("\n");
  }

  if (isRecord(value)) {
    const entries = Object.entries(value);
    if (entries.length === 0) return indent + "{}";
    return entries.map(([key, item]) => {
      const name = yamlKey(key);
      if (item !== null && typeof item === "object" && !isEmptyContainer(item)) {
        return indent + name + ":\n" + toYaml(item, depth + 1);
      }
      return indent + name + ": " + inlineValue(item);
    }).join("\n");
  }

  return indent + scalar(value as string | number | boolean | null);
}

export function jsonToYaml(input: string): ConvertResult {
  if (!input.trim()) return { ok: false, error: "Paste JSON to convert it." };
  const limitError = validateJsonLimits(input, INPUT_LIMITS.json, JSON_MAX_DEPTH.general);
  if (limitError) return { ok: false, error: limitError };
  try {
    return { ok: true, output: toYaml(JSON.parse(input)) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Invalid JSON." };
  }
}
