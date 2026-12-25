/**
 * Centralized input-size and JSON nesting-depth limits.
 * Limits are tuned to each tool's memory and CPU profile so oversized or
 * excessively nested inputs are rejected locally before expensive parsing.
 */
export const INPUT_LIMITS = {
  json: 2_000_000,
  jsonDiffSide: 1_000_000,
  jsonToCsv: 2_000_000,
  csvToJson: 2_000_000,
  jsonToCode: 1_000_000,
  base64Encode: 1_000_000,
  base64Decode: 2_000_000,
  urlEncode: 500_000,
  urlDecode: 1_000_000,
  jwt: 64_000,
} as const;

export const JSON_MAX_DEPTH = {
  general: 64,
  codegen: 40,
} as const;

export function checkInputSize(input: string, maxChars: number, label = "Input"): string | null {
  if (input.length > maxChars) {
    return `${label} exceeds the ${maxChars.toLocaleString("en-US")}-character limit (received ${input.length.toLocaleString("en-US")} characters). Use a smaller input.`;
  }
  return null;
}

/**
 * Single-pass iterative JSON nesting-depth check (O(n) time, O(1) memory).
 * Ignores brackets/braces inside string literals and rejects deeply nested
 * structures before JSON.parse or recursive walkers run.
 */
export function checkJsonDepth(input: string, maxDepth: number): string | null {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{" || ch === "[") {
      depth += 1;
      if (depth > maxDepth) {
        return `JSON nesting exceeds the maximum depth of ${maxDepth} levels. Use a less deeply nested document.`;
      }
    } else if ((ch === "}" || ch === "]") && depth > 0) {
      depth -= 1;
    }
  }
  return null;
}

export function validateJsonLimits(
  input: string,
  maxChars: number,
  maxDepth: number,
  label = "Input",
): string | null {
  return checkInputSize(input, maxChars, label) ?? checkJsonDepth(input, maxDepth);
}
