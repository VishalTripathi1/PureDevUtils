import { describe, expect, it } from "vitest";
import { INPUT_LIMITS, JSON_MAX_DEPTH } from "@/lib/input-limits";
import { jsonToCsv } from "./logic";

describe("jsonToCsv", () => {
  it("converts object arrays and flattens nested values", () => expect(jsonToCsv('[{"name":"Ada","meta":{"active":true}}]')).toEqual({ ok: true, output: "name,meta.active\nAda,true" }));
  it("escapes CSV cells", () => expect(jsonToCsv('[{"note":"one, two"}]')).toEqual({ ok: true, output: 'note\n"one, two"' }));
  it("guards against formula injection in leading =, +, -, @", () => {
    expect(jsonToCsv('[{"note":"=1+1"}]')).toEqual({ ok: true, output: "note\n'=1+1" });
    expect(jsonToCsv('[{"note":"+1+1"}]')).toEqual({ ok: true, output: "note\n'+1+1" });
    expect(jsonToCsv('[{"note":"-1+1"}]')).toEqual({ ok: true, output: "note\n'-1+1" });
    expect(jsonToCsv('[{"note":"@SUM(A1:A2)"}]')).toEqual({ ok: true, output: "note\n'@SUM(A1:A2)" });
  });
  it("guards against formula injection preceded by whitespace or control characters", () => {
    expect(jsonToCsv('[{"note":" =1+1"}]')).toEqual({ ok: true, output: "note\n' =1+1" });
    expect(jsonToCsv('[{"note":"\\t=1+1"}]')).toEqual({ ok: true, output: "note\n'\t=1+1" });
    expect(jsonToCsv('[{"note":"\\tplain"}]')).toEqual({ ok: true, output: "note\n'\tplain" });
    expect(jsonToCsv('[{"note":"\\u0000=1+1"}]')).toEqual({ ok: true, output: "note\n'\u0000=1+1" });
    expect(jsonToCsv('[{"note":"\\r=1+1"}]')).toEqual({ ok: true, output: 'note\n"\'\r=1+1"' });
    expect(jsonToCsv('[{"note":"\\n=1+1"}]')).toEqual({ ok: true, output: 'note\n"\'\n=1+1"' });
    expect(jsonToCsv('[{"note":"   +1+1"}]')).toEqual({ ok: true, output: "note\n'   +1+1" });
  });
  it("leaves normal text and ordinary numeric values unaltered", () => {
    expect(jsonToCsv('[{"text":"hello world","count":42,"price":19.99,"spaced":"  plain"}]')).toEqual({
      ok: true,
      output: "text,count,price,spaced\nhello world,42,19.99,  plain",
    });
  });
  it("handles prototype-named keys without leaking inherited properties or dropping __proto__", () => {
    const input = '[{"constructor":"c","toString":"t","valueOf":"v","hasOwnProperty":"h","__proto__":"p"},{"name":"Ada"}]';
    expect(jsonToCsv(input)).toEqual({
      ok: true,
      output: "constructor,toString,valueOf,hasOwnProperty,__proto__,name\nc,t,v,h,p,\n,,,,,Ada",
    });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
  });
  it("rejects non-array input", () => expect(jsonToCsv("{}").ok).toBe(false));
  it("rejects oversized and deeply nested JSON", () => {
    expect(jsonToCsv(" ".repeat(INPUT_LIMITS.jsonToCsv + 1)).ok).toBe(false);
    const tooDeep = "[{" + '"a":'.repeat(JSON_MAX_DEPTH.general) + "1" + "}".repeat(JSON_MAX_DEPTH.general) + "}]";
    expect(jsonToCsv(tooDeep).ok).toBe(false);
  });
});
