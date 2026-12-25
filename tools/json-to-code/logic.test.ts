import { describe, expect, it } from "vitest";
import { INPUT_LIMITS, JSON_MAX_DEPTH } from "@/lib/input-limits";
import { jsonToCode } from "./logic";

describe("jsonToCode", () => {
  it("generates TypeScript", () => {
    expect(jsonToCode('{"name":"Ada"}', "typescript")).toEqual({
      ok: true,
      output: "export interface Root {\n  name: string;\n}",
    });
  });

  it("keeps the TypeScript root interface name when a nested field is also named root", () => {
    const result = jsonToCode('{"root":{"value":1},"other":{"value":2}}', "typescript");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.output).toContain("export interface Root {");
      expect(result.output).toContain("root: Root2;");
    }
  });

  it("sanitizes reserved and numeric TypeScript interface names", () => {
    const result = jsonToCode('{"class":{"value":1},"1-item":{"enabled":true}}', "typescript");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.output).toContain("export interface ClassModel {");
      expect(result.output).toContain("export interface Model1Item {");
    }
  });

  it("generates Java using the Java model generator", () => {
    const result = jsonToCode('{"age":25,"rating":4.5}', "java");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.output).toContain("public Integer age;");
      expect(result.output).toContain("public Double rating;");
    }
  });

  it("generates Python dataclasses and a usable example loader", () => {
    const result = jsonToCode('{"name":"Ada","age":36,"active":true}', "python");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.output).toContain("import json");
      expect(result.output).toContain("name: str");
      expect(result.output).toContain("age: int");
      expect(result.output).toContain("active: bool");
      expect(result.output).toContain('def from_dict(cls, data: Dict[str, Any])');
      expect(result.output).toContain('name=str(data.get("name"))');
      expect(result.output).toContain('age=int(data.get("age"))');
      expect(result.output).toContain("model = Root.from_dict(data)");
    }
  });

  it("generates nested Python classes and list deserialization", () => {
    const result = jsonToCode(
      '{"address":{"city":"London"},"tags":["math"],"children":[{"name":"Ada"}]}',
      "python",
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.output).toContain("class Address:");
      expect(result.output).toContain("address: Address");
      expect(result.output).toContain("tags: List[str]");
      expect(result.output).toContain("children: List[ChildrenItem]");
      expect(result.output).toContain("[ChildrenItem.from_dict(item)");
    }
  });

  it("escapes embedded sample data instead of using a triple-quoted literal", () => {
    const result = jsonToCode(
      JSON.stringify({ note: "safe ''' text\nimport os\n" }),
      "python",
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.output).toContain("json_string = ");
      expect(result.output).not.toContain("text\nimport os");
      expect(result.output).toContain(String.raw`\\nimport os\\n`);
    }
  });

  it("sanitizes Python keywords and resolves field and class name collisions", () => {
    const result = jsonToCode(
      '{"async":true,"a-b":"one","a b":"two","left":{"item":{"x":1}},"right":{"item":{"y":2}}}',
      "python",
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.output).toContain("async_: bool");
      expect(result.output).toContain("a_b: str");
      expect(result.output).toContain("a_b2: str");
      expect(result.output).toContain("class Item:");
      expect(result.output).toContain("class Item2:");
    }
  });

  it("preserves $-replacement characters in Python JSON keys", () => {
    const input = JSON.stringify({
      "a$&b": "one",
      "c$$d": "two",
      "e$'f": "three",
      "g$`h": "four",
    });
    const result = jsonToCode(input, "python");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.output).toContain('data.get("a$&b")');
      expect(result.output).toContain('data.get("c$$d")');
      expect(result.output).toContain(`data.get("e$'f")`);
      expect(result.output).toContain("data.get(\"g$`h\")");
      expect(result.output).not.toContain("aKEYb");
    }
  });

  it("rejects primitive roots and empty arrays for TypeScript and Python", () => {
    for (const lang of ["typescript", "python"] as const) {
      expect(jsonToCode('"hello"', lang).ok).toBe(false);
      expect(jsonToCode("[]", lang).ok).toBe(false);
      expect(jsonToCode("[1,2]", lang).ok).toBe(false);
    }
  });

  it("represents null Python values as nullable", () => {
    const result = jsonToCode('{"middle_name":null}', "python");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.output).toContain("middle_name: Optional[Any]");
  });

  it("rejects invalid JSON", () => {
    expect(jsonToCode("{", "java").ok).toBe(false);
    expect(jsonToCode("{", "python").ok).toBe(false);
  });

  it("rejects oversized and deeply nested JSON for TypeScript and Python", () => {
    const tooBig = " ".repeat(INPUT_LIMITS.jsonToCode + 1);
    const tooDeep = '{"a":'.repeat(JSON_MAX_DEPTH.codegen + 1) + "1" + "}".repeat(JSON_MAX_DEPTH.codegen + 1);
    for (const lang of ["typescript", "python"] as const) {
      expect(jsonToCode(tooBig, lang).ok).toBe(false);
      expect(jsonToCode(tooDeep, lang).ok).toBe(false);
    }
  });
});
