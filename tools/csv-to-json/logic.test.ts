import { describe, expect, it } from "vitest";
import { INPUT_LIMITS } from "@/lib/input-limits";
import { csvToJson, parseCsv } from "./logic";

describe("csvToJson", () => {
  it("converts CSV rows to JSON objects", () => {
    expect(csvToJson("name,age\nAda,36")).toEqual({
      ok: true,
      output: '[\n  {\n    "name": "Ada",\n    "age": "36"\n  }\n]',
    });
  });

  it("parses quoted commas, escaped quotes and line breaks", () => {
    expect(parseCsv('note\n"Hello, ""Ada"""')).toEqual([["note"], ['Hello, "Ada"']]);
    expect(parseCsv('note\r\n"first line\r\nsecond line"\r\n')).toEqual([
      ["note"],
      ["first line\r\nsecond line"],
    ]);
  });

  it("rejects duplicate headers", () => {
    expect(csvToJson("name,name\nAda,Lovelace").ok).toBe(false);
  });

  it("rejects quotes in the middle of unquoted values", () => {
    expect(csvToJson('name,note\nAda,hello"world').ok).toBe(false);
  });

  it("rejects characters after a closing quote", () => {
    expect(csvToJson('name,note\nAda,"hello"x').ok).toBe(false);
  });

  it("rejects extra row cells instead of silently dropping them", () => {
    expect(csvToJson("name,age\nAda,36,extra")).toEqual({
      ok: false,
      error: "Row 2 has more fields than the 2 column headers.",
    });
  });

  it("fills missing cells with empty strings", () => {
    expect(csvToJson("name,age\nAda")).toEqual({
      ok: true,
      output: '[\n  {\n    "name": "Ada",\n    "age": ""\n  }\n]',
    });
  });

  it("rejects oversized CSV input", () => {
    expect(csvToJson("a".repeat(INPUT_LIMITS.csvToJson + 1)).ok).toBe(false);
  });
});
