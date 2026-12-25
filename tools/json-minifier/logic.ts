import { INPUT_LIMITS, JSON_MAX_DEPTH, validateJsonLimits } from "@/lib/input-limits";

export type MinifyResult = { ok: true; output: string } | { ok: false; error: string };

export function minifyJson(input: string): MinifyResult {
  if (!input.trim()) return { ok: false, error: "Paste JSON to minify it." };
  const limitError = validateJsonLimits(input, INPUT_LIMITS.json, JSON_MAX_DEPTH.general);
  if (limitError) return { ok: false, error: limitError };
  try {
    return { ok: true, output: JSON.stringify(JSON.parse(input)) };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Invalid JSON." };
  }
}
