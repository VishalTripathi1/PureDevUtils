import { describe, expect, it } from "vitest";
import { INPUT_LIMITS, JSON_MAX_DEPTH } from "@/lib/input-limits";
import { jsonToYaml } from "./logic";

describe("jsonToYaml", () => {
  it("converts nested JSON", () => {
    expect(jsonToYaml('{"name":"Ada","tags":["math",true]}')).toEqual({
      ok: true,
      output: 'name: "Ada"\ntags:\n  - "math"\n  - true',
    });
  });

  it("rejects empty input", () => {
    expect(jsonToYaml(" ").ok).toBe(false);
  });

  it("quotes unsafe keys", () => {
    expect(jsonToYaml('{"a key":1}')).toEqual({ ok: true, output: '"a key": 1' });
  });

  it("keeps empty nested objects and arrays at the correct indentation", () => {
    expect(jsonToYaml('{"emptyObject":{},"emptyArray":[],"nested":{"list":[{},[]]}}')).toEqual({
      ok: true,
      output: 'emptyObject: {}\nemptyArray: []\nnested:\n  list:\n    - {}\n    - []',
    });
  });

  it("quotes YAML-reserved keys", () => {
    expect(jsonToYaml('{"true":"yes","123":"number","normal":"value"}')).toEqual({
      ok: true,
      output: '"123": "number"\n"true": "yes"\nnormal: "value"',
    });
  });

  it("rejects oversized and deeply nested JSON", () => {
    expect(jsonToYaml(" ".repeat(INPUT_LIMITS.json + 1)).ok).toBe(false);
    expect(jsonToYaml("[".repeat(JSON_MAX_DEPTH.general) + "]".repeat(JSON_MAX_DEPTH.general)).ok).toBe(true);
    expect(jsonToYaml("[".repeat(JSON_MAX_DEPTH.general + 1) + "]".repeat(JSON_MAX_DEPTH.general + 1)).ok).toBe(false);
  });
});
