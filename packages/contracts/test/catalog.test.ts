import { expect, test } from "vitest";
import {
  parseCatalogPhone,
  parseCatalogSlug,
  parseHttpsUrl,
  parseProductCatalogInput,
  parseStoreCatalogInput,
} from "../src/catalog.js";
import { parseProductCreate } from "../src/products.js";

const valid = {
  slug: "qizil-ev",
  enabled: true,
  indexable: false,
  showPrice: false,
  showWeight: true,
  showPurity: true,
  displayName: "Qızıl Ev",
  description: "",
  phone: "+994 50 123 45 67",
  whatsapp: null,
  address: "Nizami küç., Bakı",
  openingHours: "",
  mapUrl: "https://maps.example.com/x",
  instagramUrl: "",
};

test("slug rules reject reserved, short, uppercase-only and double hyphen values", () => {
  expect(parseCatalogSlug("Qizil-Ev")).toBe("qizil-ev");
  expect(parseCatalogSlug("ab")).toBeNull();
  expect(parseCatalogSlug("api")).toBeNull();
  expect(parseCatalogSlug("a--b")).toBeNull();
  expect(parseCatalogSlug("-abc")).toBeNull();
  expect(parseCatalogSlug("qızıl")).toBeNull();
});

test("phones normalize to E.164 and links must be https", () => {
  expect(parseCatalogPhone("+994 (50) 123-45-67")).toBe("+994501234567");
  expect(parseCatalogPhone("0501234567")).toBeNull();
  expect(parseHttpsUrl("http://example.com")).toBeNull();
  expect(parseHttpsUrl("javascript:alert(1)")).toBeNull();
  expect(parseHttpsUrl("https://user:pw@example.com")).toBeNull();
  expect(parseHttpsUrl("https://instagram.com/store")).toBe(
    "https://instagram.com/store",
  );
});

test("store catalog input keeps empty optional fields as null", () => {
  const parsed = parseStoreCatalogInput(valid);
  expect(parsed).toEqual({
    input: {
      ...valid,
      description: null,
      phone: "+994501234567",
      openingHours: null,
      instagramUrl: null,
      mapUrl: "https://maps.example.com/x",
    },
  });
});

test("store catalog input rejects unknown keys and wrong types", () => {
  expect(parseStoreCatalogInput({ ...valid, storeId: "x" })).toEqual({
    field: "body",
  });
  expect(parseStoreCatalogInput({ ...valid, showPrice: "yes" })).toEqual({
    field: "showPrice",
  });
  expect(
    parseStoreCatalogInput({ ...valid, displayName: "x".repeat(81) }),
  ).toEqual({ field: "displayName" });
});

test("product catalog input requires a boolean and limits the title", () => {
  expect(parseProductCatalogInput({ catalogVisible: false })).toEqual({
    input: { catalogVisible: false, catalogTitle: null },
  });
  expect(parseProductCatalogInput({ catalogVisible: "true" })).toEqual({
    field: "catalogVisible",
  });
  expect(
    parseProductCatalogInput({ catalogVisible: true, catalogTitle: "a\nb" }),
  ).toEqual({ field: "catalogTitle" });
});

test("product create carries the catalog choice only when sent", () => {
  const base = {
    code: "R-1",
    name: "Ring",
    category: "Üzük",
    purity: 585,
    weight: "2.500",
    acquisitionCost: { amount: "100", currency: "AZN" },
  };
  const plain = parseProductCreate(base);
  expect("input" in plain && plain.input.catalogVisible).toBeUndefined();
  const hidden = parseProductCreate({ ...base, catalogVisible: false });
  expect("input" in hidden && hidden.input).toMatchObject({
    catalogVisible: false,
    catalogTitle: null,
  });
  expect(parseProductCreate({ ...base, catalogVisible: 1 })).toEqual({
    field: "catalogVisible",
  });
});
