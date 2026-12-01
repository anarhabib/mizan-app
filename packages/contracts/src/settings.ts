import { roundMoneyHalfUp, type DecimalString } from "./decimal.js";
import { officialRateCurrencies } from "./exchange-rates.js";

export const configuredCurrencies = ["AZN", ...officialRateCurrencies] as const;

export interface CurrencySettings {
  defaultCurrency: string;
  paymentCurrencies: string[];
}

export function checkoutCurrencies(settings: OrganizationSettings) {
  return settings.paymentCurrencies?.length
    ? settings.paymentCurrencies
    : [...new Set([settings.defaultCurrency, ...configuredCurrencies])];
}

export const priceRoundingSteps = [1, 5, 10] as const;
export const priceRoundingModes = ["NEAREST", "UP", "DOWN"] as const;

export interface PriceRounding {
  step: (typeof priceRoundingSteps)[number];
  mode: (typeof priceRoundingModes)[number];
}

export interface PriceRoundingInput {
  step: PriceRounding["step"] | 0;
  mode: PriceRounding["mode"];
}

/** Returns undefined when the stored values turn rounding off. */
export function readPriceRounding(
  step: unknown,
  mode: unknown,
): PriceRounding | undefined {
  const knownStep = priceRoundingSteps.find((value) => value === step);
  const knownMode = priceRoundingModes.find((value) => value === mode);
  return knownStep && knownMode
    ? { step: knownStep, mode: knownMode }
    : undefined;
}

export function priceRoundingToken({ step, mode }: PriceRounding) {
  return `${step}:${mode}`;
}

/**
 * Rounds a non-negative calculated price to whole currency steps. The amount is
 * first taken at the currency's minor units, so the result follows the price
 * that would otherwise be shown. A price that would become zero is kept.
 */
export function roundPrice(
  amount: DecimalString,
  { step, mode }: PriceRounding,
  minorUnits: number,
): DecimalString {
  const shown = roundMoneyHalfUp(amount, minorUnits);
  const units = BigInt(shown.replace(".", ""));
  const scale = 10n ** BigInt(minorUnits);
  const stepUnits = BigInt(step) * scale;
  const remainder = units % stepUnits;
  const roundUp =
    remainder > 0n &&
    (mode === "UP" || (mode === "NEAREST" && remainder * 2n >= stepUnits));
  const rounded = units - remainder + (roundUp ? stepUnits : 0n);
  if (rounded === 0n) return shown;
  const whole = (rounded / scale).toString();
  return minorUnits ? `${whole}.${"0".repeat(minorUnits)}` : whole;
}

export const defaultPurities = [375, 585, 750, 916, 999] as const;

export interface OrganizationSettings {
  defaultCurrency: string;
  paymentCurrencies?: string[];
  priceRounding?: PriceRounding;
  salespersonCanViewAcquisitionCost: boolean;
}
export interface PurityGrade {
  value: number;
  active: boolean;
}
export interface TradingSettings {
  settings: OrganizationSettings;
  purities: PurityGrade[];
}

export function parsePurity(value: unknown): number | null {
  return typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 1 &&
    value <= 999
    ? value
    : null;
}
