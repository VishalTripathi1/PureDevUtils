import { describe, expect, it } from "vitest";
import { INPUT_LIMITS, JSON_MAX_DEPTH } from "@/lib/input-limits";
import { diffJson } from "./logic";

describe("diffJson", () => {
  it("reports added, removed, and changed object values", () => {
    expect(diffJson('{"a":1,"old":true}', '{"a":2,"new":true}')).toEqual({ ok: true, entries: [
      { path: "root.a", kind: "changed", left: 1, right: 2 },
      { path: "root.new", kind: "added", right: true },
      { path: "root.old", kind: "removed", left: true },
    ] });
  });
  it("treats prototype-named keys as normal own JSON properties", () => {
    expect(diffJson('{}', '{"constructor":"c","toString":"t","__proto__":"p"}')).toEqual({
      ok: true,
      entries: [
        { path: "root.__proto__", kind: "added", right: "p" },
        { path: "root.constructor", kind: "added", right: "c" },
        { path: "root.toString", kind: "added", right: "t" },
      ],
    });
    expect(diffJson('{"constructor":"c","toString":"t","__proto__":"p"}', '{}')).toEqual({
      ok: true,
      entries: [
        { path: "root.__proto__", kind: "removed", left: "p" },
        { path: "root.constructor", kind: "removed", left: "c" },
        { path: "root.toString", kind: "removed", left: "t" },
      ],
    });
    expect(diffJson('{"__proto__":"a","constructor":"b"}', '{"__proto__":"x","constructor":"y"}')).toEqual({
      ok: true,
      entries: [
        { path: "root.__proto__", kind: "changed", left: "a", right: "x" },
        { path: "root.constructor", kind: "changed", left: "b", right: "y" },
      ],
    });
  });
  it("compares arrays by index", () => expect(diffJson('[1,2]', '[1,3]').ok && (diffJson('[1,2]', '[1,3]') as { entries: { path: string }[] }).entries[0].path).toBe("root[1]"));
  it("requires both documents", () => expect(diffJson("{}", "").ok).toBe(false));
  it("rejects invalid JSON", () => expect(diffJson("{", "{}").ok).toBe(false));
  it("rejects oversized and deeply nested JSON on either side", () => {
    expect(diffJson(" ".repeat(INPUT_LIMITS.jsonDiffSide + 1), "{}").ok).toBe(false);
    expect(diffJson("{}", " ".repeat(INPUT_LIMITS.jsonDiffSide + 1)).ok).toBe(false);
    const okDeep = "[".repeat(JSON_MAX_DEPTH.general) + "]".repeat(JSON_MAX_DEPTH.general);
    const tooDeep = "[".repeat(JSON_MAX_DEPTH.general + 1) + "]".repeat(JSON_MAX_DEPTH.general + 1);
    expect(diffJson(okDeep, okDeep).ok).toBe(true);
    expect(diffJson(tooDeep, "{}").ok).toBe(false);
    expect(diffJson("{}", tooDeep).ok).toBe(false);
  });
});
