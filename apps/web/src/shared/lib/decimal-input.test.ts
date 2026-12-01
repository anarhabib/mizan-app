import { describe, expect, it, vi } from "vitest";
import { normalizeDecimalSeparator } from "./decimal-input";

function normalize(value: string, caret = value.length) {
  const input = {
    value,
    selectionStart: caret,
    selectionEnd: caret,
    setSelectionRange: vi.fn(),
  };
  normalizeDecimalSeparator(input);
  return input;
}

describe("normalizeDecimalSeparator", () => {
  it.each([
    ["2,6", "2.6"],
    ["2,", "2."],
    ["0,001", "0.001"],
    ["-2,5", "-2.5"],
    // Digits are never added, removed or rounded.
    ["12345678901234,5600", "12345678901234.5600"],
  ])("converts %s to %s", (typed, expected) => {
    expect(normalize(typed).value).toBe(expected);
  });

  it.each(["", "26", "2.6", "1,250.50", "1.250,50", "1,250,000", "2,6."])(
    "leaves %s unchanged",
    (typed) => {
      const input = normalize(typed);
      expect(input.value).toBe(typed);
      expect(input.setSelectionRange).not.toHaveBeenCalled();
    },
  );

  it("keeps the caret when a comma is typed mid-value", () => {
    expect(normalize("12,5", 3).setSelectionRange).toHaveBeenCalledWith(3, 3);
  });
});
