import { locale, tr } from "../i18n";
// All demo money is integer qəpik, weights are integer milligrams and
// per-gram rates are integers with 4 decimals. No floating-point amounts.

const separators = { az: [".", ","], en: [",", "."], ru: [" ", ","] };

const number = (whole: number, fraction: number, places: number) => {
  const [thousands, decimal] = separators[locale()];
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, thousands);
  return `${grouped}${decimal}${String(fraction).padStart(places, "0")}`;
};

export function money(qepik: number, currency = "AZN") {
  const abs = Math.abs(qepik);
  const sign = qepik < 0 ? "−" : "";
  return `${sign}${number(Math.floor(abs / 100), abs % 100, 2)} ${currency}`;
}

export const grams = (mg: number) =>
  `${number(Math.floor(mg / 1000), mg % 1000, 3)} ${tr("g")}`;

export const rate = (rate4: number) =>
  money(Math.floor((rate4 + 50) / 100), "AZN");

/** Decimal text to a scaled integer; null when the text is not a valid amount. */
export function parseDecimal(text: string, places: number): number | null {
  const match = /^(\d{1,7})(?:[.,](\d*))?$/.exec(text.trim());
  if (!match || (match[2]?.length ?? 0) > places) return null;
  return (
    Number(match[1]) * 10 ** places +
    Number((match[2] ?? "").padEnd(places, "0") || "0")
  );
}

export const plain = (value: number, places: number) => {
  const unit = 10 ** places;
  return `${Math.floor(value / unit)}.${String(value % unit).padStart(places, "0")}`;
};

/** weight (mg) × rate (4 dp per gram) → qəpik, half up. */
export const priceOf = (mg: number, rate4: number) =>
  Math.floor((mg * rate4 + 50_000) / 100_000);

/** Foreign amount (minor units) × AZN rate (4 dp) → qəpik, half up. */
export const toAzn = (minor: number, rate4: number) =>
  Math.floor((minor * rate4 + 5_000) / 10_000);

export type RoundDirection = "nearest" | "up" | "down";

export function roundPrice(
  qepik: number,
  step: number,
  direction: RoundDirection,
) {
  if (!step) return qepik;
  const unit = step * 100;
  const method = { nearest: Math.round, up: Math.ceil, down: Math.floor };
  return method[direction](qepik / unit) * unit;
}

export const today = "08.12.2026";
export const now = `${today} 12:00`;
