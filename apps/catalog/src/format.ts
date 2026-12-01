import {
  categoryLabel,
  parseDecimal,
  roundMoneyHalfUp,
  type MoneyInput,
  type PublicProduct,
} from "@mizan/contracts";
import type { Locale, Translate } from "./i18n";

// Same separators as the internal app; decimal strings are never converted to numbers.
export function formatDecimal(value: string, locale: Locale) {
  const [integer = "", fraction] = value.split(".");
  const separator = locale === "en" ? "," : locale === "ru" ? " " : ".";
  const point = locale === "en" ? "." : ",";
  const whole = integer.replace(/\B(?=(\d{3})+(?!\d))/g, separator);
  return `${whole}${fraction ? point + fraction : ""}`;
}

export function formatMoney(money: MoneyInput, locale: Locale) {
  return `${formatDecimal(roundMoneyHalfUp(money.amount, 2), locale)} ${money.currency}`;
}

export function formatWeight(value: string, locale: Locale, t: Translate) {
  parseDecimal(value, 3);
  return `${formatDecimal(value, locale)} ${t("grams")}`;
}

export function productTitle(product: PublicProduct, locale: Locale) {
  return product.title ?? categoryLabel(product.category, locale);
}

/** Groups Azerbaijani numbers as +994 12 555 01 23; other countries stay compact. */
export function formatPhone(value: string) {
  const match = /^\+994(\d{2})(\d{3})(\d{2})(\d{2})$/.exec(value);
  return match ? `+994 ${match.slice(1).join(" ")}` : value;
}
