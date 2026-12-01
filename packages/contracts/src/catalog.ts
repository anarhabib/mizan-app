import type { MoneyInput } from "./money.js";

// Owner-facing settings for one store's public catalog.
export interface StoreCatalogSettings {
  slug: string | null;
  enabled: boolean;
  indexable: boolean;
  showPrice: boolean;
  showWeight: boolean;
  showPurity: boolean;
  displayName: string | null;
  description: string | null;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  openingHours: string | null;
  mapUrl: string | null;
  instagramUrl: string | null;
  hasLogo: boolean;
  hasCover: boolean;
  /** The store's internal name, shown when displayName is empty. */
  storeName: string;
}

export type StoreCatalogInput = Omit<
  StoreCatalogSettings,
  "hasLogo" | "hasCover" | "storeName" | "slug"
> & { slug: string };

export const catalogTextLimits = {
  displayName: 80,
  description: 600,
  address: 200,
  openingHours: 200,
  catalogTitle: 120,
} as const;

export const catalogSlugPattern = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const reservedSlugs = new Set([
  "api",
  "admin",
  "assets",
  "static",
  "www",
  "app",
  "catalog",
  "media",
  "robots-txt",
  "sitemap",
  "health",
]);

export function parseCatalogSlug(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const slug = value.trim().toLowerCase();
  return catalogSlugPattern.test(slug) &&
    !slug.includes("--") &&
    !reservedSlugs.has(slug)
    ? slug
    : null;
}

/** E.164 without spaces, for example +994501234567. */
export function parseCatalogPhone(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const compact = value.replace(/[\s()-]/g, "");
  return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null;
}

export function parseHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 500) return null;
  const url = URL.parse(value.trim());
  return url && url.protocol === "https:" && !url.username && !url.password
    ? url.href
    : null;
}

export function parseCatalogText(value: unknown, maxLength: number) {
  if (
    typeof value !== "string" ||
    /[\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(value.replace(/\n/g, " "))
  )
    return null;
  const text = value.trim();
  return text.length > 0 && text.length <= maxLength ? text : null;
}

type CatalogField = keyof StoreCatalogInput;
const booleanFields = [
  "enabled",
  "indexable",
  "showPrice",
  "showWeight",
  "showPurity",
] as const;
const textFields = [
  "displayName",
  "description",
  "address",
  "openingHours",
] as const;

export function parseStoreCatalogInput(
  value: unknown,
): { input: StoreCatalogInput } | { field: CatalogField | "body" } {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return { field: "body" };
  const raw = value as Record<string, unknown>;
  const known = new Set<string>([
    "slug",
    ...booleanFields,
    ...textFields,
    "phone",
    "whatsapp",
    "mapUrl",
    "instagramUrl",
  ]);
  if (Object.keys(raw).some((key) => !known.has(key))) return { field: "body" };
  const slug = parseCatalogSlug(raw.slug);
  if (!slug) return { field: "slug" };
  const input = { slug } as StoreCatalogInput;
  for (const key of booleanFields) {
    if (typeof raw[key] !== "boolean") return { field: key };
    input[key] = raw[key];
  }
  const empty = (entry: unknown) =>
    entry === null || entry === undefined || entry === "";
  for (const key of textFields) {
    if (empty(raw[key])) {
      input[key] = null;
      continue;
    }
    const text = parseCatalogText(raw[key], catalogTextLimits[key]);
    if (!text) return { field: key };
    input[key] = text;
  }
  for (const key of ["phone", "whatsapp"] as const) {
    if (empty(raw[key])) {
      input[key] = null;
      continue;
    }
    const phone = parseCatalogPhone(raw[key]);
    if (!phone) return { field: key };
    input[key] = phone;
  }
  for (const key of ["mapUrl", "instagramUrl"] as const) {
    if (empty(raw[key])) {
      input[key] = null;
      continue;
    }
    const url = parseHttpsUrl(raw[key]);
    if (!url) return { field: key };
    input[key] = url;
  }
  return { input };
}

/** Per-product catalog choice, as sent on create or later update. */
export interface ProductCatalogInput {
  catalogVisible: boolean;
  catalogTitle: string | null;
}

export function parseProductCatalogInput(
  value: unknown,
):
  | { input: ProductCatalogInput }
  | { field: keyof ProductCatalogInput | "body" } {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return { field: "body" };
  const raw = value as Record<string, unknown>;
  if (
    Object.keys(raw).some(
      (key) => key !== "catalogVisible" && key !== "catalogTitle",
    )
  )
    return { field: "body" };
  if (typeof raw.catalogVisible !== "boolean")
    return { field: "catalogVisible" };
  let catalogTitle: string | null = null;
  if (
    raw.catalogTitle !== undefined &&
    raw.catalogTitle !== null &&
    raw.catalogTitle !== ""
  ) {
    catalogTitle = parseCatalogText(
      raw.catalogTitle,
      catalogTextLimits.catalogTitle,
    );
    if (!catalogTitle || catalogTitle.includes("\n"))
      return { field: "catalogTitle" };
  }
  return { input: { catalogVisible: raw.catalogVisible, catalogTitle } };
}

// Public response shapes. They are written field by field and never derived
// from internal product types, so a new private field cannot leak by default.

export interface PublicCatalogCategory {
  /** Category id, used only as a filter value. */
  id: string;
  code: string | null;
  name: string;
}

export interface PublicStore {
  slug: string;
  name: string;
  indexable: boolean;
  description?: string;
  phone?: string;
  whatsapp?: string;
  address?: string;
  openingHours?: string;
  mapUrl?: string;
  instagramUrl?: string;
  /** Version token for the logo and cover media URLs. */
  logo?: string;
  cover?: string;
  categories: PublicCatalogCategory[];
}

export interface PublicProduct {
  publicId: string;
  title: string | null;
  category: { code: string | null; name: string };
  purity?: number;
  weight?: string;
  /** Present only when the store shows prices and the item has a fixed price. */
  price?: MoneyInput;
  /** Version token for the image media URL; absent without a photo. */
  image?: string;
}

export interface PublicProductPage {
  items: PublicProduct[];
  nextCursor?: string;
}

export const publicImageSizes = [480, 960, 1600] as const;
export type PublicImageSize = (typeof publicImageSizes)[number];
export const maxPublicSearchLength = 60;
export const publicPageSize = 24;
