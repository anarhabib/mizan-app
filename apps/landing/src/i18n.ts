// The Azerbaijani text is the key; `translations.ts` holds English and Russian.
import { translations } from "./translations";

export const locales = ["az", "en", "ru"] as const;
export type Locale = (typeof locales)[number];

const storageKey = "misqal-landing-locale";

let current: Locale = "az";

export const locale = () => current;

/** Called by the root component before it renders the page. */
export function useLocaleValue(next: Locale) {
  current = next;
}

export function tr<T>(value: T): T {
  if (current === "az" || typeof value !== "string") return value;
  const found = translations[value];
  return found ? (found[current === "en" ? 0 : 1] as T) : value;
}

export function initialLocale(): Locale {
  const wanted =
    new URLSearchParams(location.search).get("lang") ?? stored() ?? "az";
  return locales.find((code) => code === wanted) ?? "az";
}

function stored() {
  try {
    return localStorage.getItem(storageKey);
  } catch {
    return null; // Storage can be blocked; the choice then lasts one visit.
  }
}

export function rememberLocale(next: Locale) {
  try {
    localStorage.setItem(storageKey, next);
  } catch {
    // See stored().
  }
  const url = new URL(location.href);
  if (next === "az") url.searchParams.delete("lang");
  else url.searchParams.set("lang", next);
  history.replaceState(null, "", url);
}
