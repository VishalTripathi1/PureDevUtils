import { describe, expect, it } from "vitest";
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
});
