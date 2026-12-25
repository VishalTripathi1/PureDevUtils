import { describe, expect, it } from "vitest";
import { checkInputSize, checkJsonDepth, validateJsonLimits } from "./input-limits";

describe("input limits", () => {
  it("allows empty and exact-limit inputs and rejects oversized inputs", () => {
    expect(checkInputSize("", 10)).toBeNull();
    expect(checkInputSize("a".repeat(10), 10)).toBeNull();
    expect(checkInputSize("a".repeat(11), 10)).toContain("10-character limit");
  });

  it("measures JSON nesting depth for objects and arrays without recursion", () => {
    expect(checkJsonDepth("", 2)).toBeNull();
    expect(checkJsonDepth('{"a":[1,2]}', 2)).toBeNull();
    expect(checkJsonDepth('{"a":[1,2]}', 1)).toContain("maximum depth of 1");
    expect(checkJsonDepth("[".repeat(64) + "]".repeat(64), 64)).toBeNull();
    expect(checkJsonDepth("[".repeat(65) + "]".repeat(65), 64)).toContain("maximum depth of 64");
    expect(checkJsonDepth("[".repeat(5000), 64)).toContain("maximum depth of 64");
  });

  it("ignores braces and brackets inside JSON string literals including escapes", () => {
    const withBraces = JSON.stringify({ text: "{{{{[[[[\"}}]]" });
    expect(checkJsonDepth(withBraces, 1)).toBeNull();
    expect(checkJsonDepth('{"a":"\\\\","b":"[[[[["}', 1)).toBeNull();
  });

  it("does not underflow depth on stray closing brackets", () => {
    expect(checkJsonDepth("}}}}" + "[".repeat(4) + "]".repeat(4), 3)).toContain("maximum depth of 3");
  });

  it("checks size before depth in validateJsonLimits", () => {
    expect(validateJsonLimits("[".repeat(20), 10, 2)).toContain("10-character limit");
    expect(validateJsonLimits("[[[[]]]]", 20, 2)).toContain("maximum depth of 2");
    expect(validateJsonLimits("[[1]]", 20, 2)).toBeNull();
  });
});
