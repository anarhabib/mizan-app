import { renderToString } from "react-dom/server.browser";
import { describe, expect, test, vi } from "vitest";
import type { PublicProductPage, PublicStore } from "@mizan/contracts";
import { dictionaryKeys, readLocale, translator } from "../src/i18n";
import { formatMoney, formatPhone, formatWeight } from "../src/format";
import {
  StorePage,
  productHref,
  storeHref,
  whatsappHref,
  type PageContext,
} from "../src/pages";
import { handle } from "../src/worker";

const store: PublicStore = {
  slug: "qizil-ev",
  name: 'Qızıl <script>alert("x")</script>',
  indexable: false,
  phone: "+994125550123",
  whatsapp: "+994505550123",
  address: "Nizami küçəsi 42",
  categories: [{ id: "c1", code: "RING", name: "Üzük" }],
};
const page: PublicProductPage = {
  items: [
    {
      publicId: "11111111-1111-4111-8111-111111111111",
      title: null,
      category: { code: "RING", name: "Üzük" },
      weight: "2.345",
      purity: 585,
    },
  ],
};

function context(locale: "az" | "en" | "ru" = "az"): PageContext {
  return {
    locale,
    t: translator(locale),
    origin: "https://catalog.example",
    assets: { css: [] },
  };
}

test("every language has the same message keys", () => {
  expect(dictionaryKeys.en).toEqual(dictionaryKeys.az);
  expect(dictionaryKeys.ru).toEqual(dictionaryKeys.az);
  expect(readLocale("ru")).toBe("ru");
  expect(readLocale("de")).toBe("az");
});

test("decimal strings are formatted without number conversion", () => {
  const t = translator("az");
  expect(formatWeight("1234.500", "az", t)).toBe("1.234,500 q");
  expect(formatMoney({ amount: "2150.505", currency: "USD" }, "en")).toBe(
    "2,150.51 USD",
  );
  expect(formatPhone("+994125550123")).toBe("+994 12 555 01 23");
  expect(formatPhone("+4930123456")).toBe("+4930123456");
});

test("links keep the language and contact links are prefilled", () => {
  expect(storeHref("qizil-ev", "en", { category: "c1" })).toBe(
    "/qizil-ev?category=c1&lang=en",
  );
  expect(productHref("qizil-ev", "abc", "az")).toBe("/qizil-ev/p/abc");
  expect(whatsappHref("+994 50 555 01 23", "Salam & bu")).toBe(
    "https://wa.me/994505550123?text=Salam%20%26%20bu",
  );
});

describe("store page", () => {
  test("escapes owner text and localizes category labels", () => {
    const html = renderToString(
      <StorePage view={{ store, page }} context={context("ru")} />,
    );
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain("Кольцо");
    expect(html).toContain("2,345 г");
    expect(html).not.toContain("AZN");
  });

  test("an empty collection shows the empty state, not a grid", () => {
    const html = renderToString(
      <StorePage view={{ store, page: { items: [] } }} context={context()} />,
    );
    expect(html).toContain("Kolleksiya hazırlanır");
    expect(html).not.toContain("data-grid");
  });
});

describe("worker", () => {
  test("unknown pages are 404 and responses carry a strict policy", async () => {
    const response = await handle(new Request("https://catalog.example/"), {
      API_ORIGIN: "https://api.example",
    });
    expect(response.status).toBe(404);
    expect(response.headers.get("content-security-policy")).toContain(
      "default-src 'none'",
    );
  });

  test("an unavailable API is a 503 that is not cached", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}", { status: 503 }));
    try {
      const response = await handle(
        new Request("https://catalog.example/qizil-ev"),
        { API_ORIGIN: "https://api.example" },
      );
      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
    } finally {
      fetchMock.mockRestore();
    }
  });

  test("API redirects are never followed, using a mode Cloudflare accepts", async () => {
    const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(
      async () =>
        new Response(null, {
          status: 302,
          headers: { location: "https://elsewhere.example" },
        }),
    );
    try {
      const response = await handle(
        new Request("https://catalog.example/qizil-ev"),
        { API_ORIGIN: "https://api.example" },
      );
      expect(response.status).toBe(503);
      for (const [, init] of fetchMock.mock.calls)
        expect(init!.redirect).toBe("manual");
    } finally {
      fetchMock.mockRestore();
    }
  });

  test("the visitor address reaches the API only with the shared secret", async () => {
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async (input) =>
        String(input).includes("/products")
          ? Response.json(page)
          : Response.json(store),
      );
    try {
      const response = await handle(
        new Request("https://catalog.example/qizil-ev", {
          headers: { "cf-connecting-ip": "203.0.113.9" },
        }),
        { API_ORIGIN: "https://api.example", CATALOG_PROXY_SECRET: "s" },
      );
      expect(response.status).toBe(200);
      const headers = fetchMock.mock.calls[0]![1]!.headers as Record<
        string,
        string
      >;
      expect(headers["x-catalog-client-ip"]).toBe("203.0.113.9");
      expect(headers["x-catalog-proxy-secret"]).toBe("s");
      const html = await response.text();
      expect(html).toContain('<html lang="az">');
      expect(html).toContain('content="noindex, follow"');
    } finally {
      fetchMock.mockRestore();
    }
  });
});
