import { expect, it } from "vitest";
import { readPriceRounding, roundPrice } from "../src/index.js";

it.each([
  ["210.56", 1, "NEAREST", "211.00"],
  ["210.49", 1, "NEAREST", "210.00"],
  ["210.50", 1, "NEAREST", "211.00"],
  ["210.10", 1, "UP", "211.00"],
  ["210.90", 1, "DOWN", "210.00"],
  ["210.56", 5, "NEAREST", "210.00"],
  ["212.50", 5, "NEAREST", "215.00"],
  ["210.56", 5, "UP", "215.00"],
  ["210.56", 10, "DOWN", "210.00"],
  // A whole step stays unchanged, including after the minor-unit rounding.
  ["210.000000000000001", 1, "UP", "210.00"],
  // A positive price is never rounded away to zero.
  ["4.20", 10, "NEAREST", "4.20"],
  ["0.75", 1, "DOWN", "0.75"],
  ["0", 5, "UP", "0.00"],
  ["9999999999999998.01", 1, "UP", "9999999999999999.00"],
] as const)("rounds %s by %i %s", (amount, step, mode, expected) => {
  expect(roundPrice(amount, { step, mode }, 2)).toBe(expected);
});

it("keeps the currency's minor units", () => {
  const rounding = { step: 1, mode: "NEAREST" } as const;
  expect(roundPrice("210.5555", rounding, 3)).toBe("211.000");
  expect(roundPrice("210.4", rounding, 0)).toBe("210");
});

it("reads only supported settings", () => {
  expect(readPriceRounding(5, "UP")).toEqual({ step: 5, mode: "UP" });
  expect(readPriceRounding(0, "UP")).toBeUndefined();
  expect(readPriceRounding(2, "NEAREST")).toBeUndefined();
});
