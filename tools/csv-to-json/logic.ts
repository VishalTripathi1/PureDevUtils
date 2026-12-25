import { INPUT_LIMITS, checkInputSize } from "@/lib/input-limits";

export type ConvertResult = { ok: true; output: string } | { ok: false; error: string };

export function parseCsv(input: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  let closedQuote = false;

  const pushField = () => {
    row.push(value);
    value = "";
    closedQuote = false;
  };

  const pushRow = () => {
    pushField();
    if (row.length > 1 || row[0] !== "") rows.push(row);
    row = [];
  };

  for (let index = 0; index < input.length; index += 1) {
    const character = input[index];

    if (quoted) {
      if (character === '"' && input[index + 1] === '"') {
        value += '"';
        index += 1;
      } else if (character === '"') {
        quoted = false;
        closedQuote = true;
      } else {
        value += character;
      }
      continue;
    }

    if (closedQuote) {
      if (character === ",") {
        pushField();
      } else if (character === "\n" || character === "\r") {
        if (character === "\r" && input[index + 1] === "\n") index += 1;
        pushRow();
      } else {
        throw new Error("Only a comma or line break can follow a quoted CSV value.");
      }
      continue;
    }

    if (character === '"') {
      if (value.length > 0) {
        throw new Error("A quoted CSV value must start with a quote at the beginning of its field.");
      }
      quoted = true;
    } else if (character === ",") {
      pushField();
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && input[index + 1] === "\n") index += 1;
      pushRow();
    } else {
      value += character;
    }
  }

  if (quoted) throw new Error("CSV has an unclosed quoted value.");
  if (closedQuote || value.length > 0 || row.length > 0) pushField();
  if (row.length > 0 && (row.length > 1 || row[0] !== "")) rows.push(row);

  return rows;
}

export function csvToJson(input: string): ConvertResult {
  if (!input.trim()) return { ok: false, error: "Paste CSV to convert it." };
  const sizeError = checkInputSize(input, INPUT_LIMITS.csvToJson, "CSV input");
  if (sizeError) return { ok: false, error: sizeError };

  try {
    const [headers, ...data] = parseCsv(input);

    if (!headers?.length || headers.some((header) => !header.trim())) {
      return { ok: false, error: "The CSV header row must contain a name for every column." };
    }
    if (new Set(headers).size !== headers.length) {
      return { ok: false, error: "CSV header names must be unique." };
    }

    const extraCellsRow = data.findIndex((row) => row.length > headers.length);
    if (extraCellsRow !== -1) {
      return {
        ok: false,
        error: "Row " + (extraCellsRow + 2) + " has more fields than the " + headers.length + " column headers.",
      };
    }

    return {
      ok: true,
      output: JSON.stringify(
        data.map((row) =>
          Object.fromEntries(headers.map((header, index) => [header, row[index] ?? ""])),
        ),
        null,
        2,
      ),
    };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Invalid CSV." };
  }
}
