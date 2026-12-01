import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { createDatabase } from "@mizan/database";
import type {
  PublicProduct,
  PublicProductPage,
  PublicStore,
  SaleResult,
  SaleReturnQuote,
  StoreCatalogSettings,
} from "@mizan/contracts";
import type { FastifyInstance, HTTPMethods } from "fastify";
import { buildApp } from "../src/app.js";
import { photoDirectory } from "../src/modules/products/product.storage.js";
import type { ProductPhotoStorage } from "../src/modules/products/product.storage.js";

const url = process.env.MIZAN_TEST_DATABASE_URL;
if (url && !["127.0.0.1", "localhost", "[::1]"].includes(new URL(url).hostname))
  throw new Error("Use a disposable local database");
const db = url ? createDatabase(url) : undefined;
const bakuDay = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Baku" });

// Unique values written into every private field. None may appear publicly.
const marker = {
  name: "PRIVATE-NAME-7f3a",
  code: "PRIVATE-CODE-7f3a",
  note: "PRIVATE-NOTE-7f3a",
  cost: "4321.9876",
  price: "777.55",
  supplier: "PRIVATE-SUPPLIER-7f3a",
};

const publicKeys = new Set([
  "publicId",
  "title",
  "category",
  "purity",
  "weight",
  "price",
  "image",
]);

describe.skipIf(!db)("public catalog", () => {
  let app: FastifyInstance;
  let scope: { organizationId: string; storeId: string };
  let secondStore: string;
  let slug: string;
  const owner = randomUUID();
  const staff = randomUUID();
  const rival = randomUUID();
  const identities = new Set<string>([owner, staff, rival]);
  const objects = new Map<string, Uint8Array>();
  const storage: ProductPhotoStorage = {
    signUpload: async (key) => "https://example.test/upload/" + key,
    inspect: async (key) =>
      objects.has(key)
        ? { contentType: "image/jpeg", size: objects.get(key)!.byteLength }
        : null,
    signDownload: async (key) => "https://example.test/download/" + key,
    signDownloads: async (keys) =>
      new Map(keys.map((key) => [key, "https://example.test/d/" + key])),
    read: async (key) => objects.get(key) ?? null,
  };

  beforeAll(async () => {
    app = await buildApp({
      access: {
        db: db!,
        verifyToken: async (userId) =>
          identities.has(userId) ? { userId } : null,
      },
      onboardingDb: db,
      settingsDb: db,
      salesDb: db,
      products: { db: db!, storage },
      publicCatalog: { db: db!, storage },
    });
    const onboard = async (user: string, name: string) => {
      const response = await app.inject({
        method: "POST",
        url: "/api/v1/onboarding",
        headers: { authorization: `Bearer ${user}` },
        payload: {
          fullName: name,
          organizationName: name,
          storeName: `${name} store`,
          defaultCurrency: "AZN",
        },
      });
      expect(response.statusCode, response.body).toBe(200);
      return response.json<{ organizationId: string; storeId: string }>();
    };
    const { organizationId, storeId } = await onboard(owner, "Catalog owner");
    scope = { organizationId, storeId };
    await onboard(rival, "Rival owner");
    secondStore = (
      await db!.store.create({
        data: { organizationId: scope.organizationId, name: "Second" },
      })
    ).id;
    await db!.storeAssignment.create({
      data: { ...scope, storeId: secondStore, userId: owner },
    });
    await db!.user.create({ data: { id: staff } });
    await db!.organizationMembership.create({
      data: {
        organizationId: scope.organizationId,
        userId: staff,
        role: "SALESPERSON",
      },
    });
    await db!.storeAssignment.create({ data: { ...scope, userId: staff } });
    slug = `store-${randomUUID().slice(0, 8)}`;
  });

  afterAll(async () => {
    await app?.close();
    await db?.$disconnect();
  });

  function send(
    method: HTTPMethods,
    path: string,
    payload?: object,
    options: { auth?: string; storeId?: string; query?: boolean } = {},
  ) {
    const query =
      options.query === false
        ? ""
        : "?" +
          new URLSearchParams({
            ...scope,
            storeId: options.storeId ?? scope.storeId,
          });
    return app.inject({
      method,
      url: `/api/v1${path}${query}`,
      headers: {
        authorization: `Bearer ${options.auth ?? owner}`,
        "idempotency-key": randomUUID(),
      },
      payload,
    });
  }

  const settingsPath = (storeId = scope.storeId) =>
    `/organizations/${scope.organizationId}/stores/${storeId}/catalog`;
  const baseSettings = () => ({
    slug,
    enabled: true,
    indexable: false,
    showPrice: false,
    showWeight: true,
    showPurity: true,
    displayName: "Qızıl Ev",
    description: "Əl işi zərgərlik",
    phone: "+994 50 123 45 67",
    whatsapp: "+994501234567",
    address: "Nizami küç. 10, Bakı",
    openingHours: "10:00–20:00",
    mapUrl: "",
    instagramUrl: "https://instagram.com/qizilev",
  });
  const saveSettings = (change: object = {}, auth = owner, storeId?: string) =>
    send(
      "PATCH",
      settingsPath(storeId),
      { ...baseSettings(), ...change },
      { auth, query: false },
    );

  function publicGet(path: string) {
    return app.inject({ method: "GET", url: `/api/v1/public/catalogs${path}` });
  }
  async function publicList(query = "") {
    const response = await publicGet(`/${slug}/products${query}`);
    expect(response.statusCode, response.body).toBe(200);
    return response.json<PublicProductPage>();
  }
  async function publicIds() {
    return (await publicList()).items.map(({ publicId }) => publicId);
  }

  async function createProduct(code: string, extra: object = {}) {
    const response = await send("POST", "/products", {
      code,
      name: `${marker.name} ${code}`,
      category: "Ring",
      purity: 585,
      weight: "2.345",
      acquisitionCost: { amount: marker.cost, currency: "AZN" },
      fixedSellingPrice: { amount: marker.price, currency: "AZN" },
      note: marker.note,
      ...extra,
    });
    expect(response.statusCode, response.body).toBe(201);
    const { id } = response.json<{ id: string }>();
    const row = await db!.product.findFirstOrThrow({
      where: { id },
      select: { catalogPublicId: true, catalogVisible: true },
    });
    return { id, publicId: row.catalogPublicId, visible: row.catalogVisible };
  }

  test("only the owner reads and saves catalog settings; the address is set once", async () => {
    const initial = await send("GET", settingsPath(), undefined, {
      query: false,
    });
    expect(initial.statusCode, initial.body).toBe(200);
    expect(initial.json<StoreCatalogSettings>()).toMatchObject({
      slug: null,
      enabled: false,
      showPrice: false,
      showWeight: true,
      showPurity: true,
      storeName: "Catalog owner store",
    });
    for (const auth of [staff, rival]) {
      expect(
        (await send("GET", settingsPath(), undefined, { auth, query: false }))
          .statusCode,
      ).toBe(403);
      expect((await saveSettings({}, auth)).statusCode).toBe(403);
    }
    expect((await saveSettings({ slug: "Bad slug" })).statusCode).toBe(400);
    expect((await saveSettings({ mapUrl: "http://x.test" })).statusCode).toBe(
      400,
    );
    expect((await saveSettings({ storeId: secondStore })).statusCode).toBe(400);
    const saved = await saveSettings({ enabled: false });
    expect(saved.statusCode, saved.body).toBe(200);
    expect(saved.json<StoreCatalogSettings>()).toMatchObject({
      slug,
      phone: "+994501234567",
      mapUrl: null,
    });
    expect((await saveSettings({ slug: `${slug}-x` })).statusCode).toBe(400);
    // Another store cannot take the same address.
    expect((await saveSettings({}, owner, secondStore)).statusCode).toBe(409);
    expect(saved.headers["cache-control"]).toBe("private, no-store");
  });

  test("a disabled or unknown catalog is a uniform 404 without authentication", async () => {
    const disabled = await publicGet(`/${slug}`);
    const unknown = await publicGet(`/missing-store-x`);
    const malformed = await publicGet(`/NOT_A_SLUG`);
    for (const response of [disabled, unknown, malformed]) {
      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({
        code: "NOT_FOUND",
        message: "Not found.",
      });
    }
    expect((await saveSettings()).statusCode).toBe(200);
  });

  test("new products are visible by default; opting out and existing products stay hidden", async () => {
    const shown = await createProduct("CAT-1");
    const hidden = await createProduct("CAT-2", { catalogVisible: false });
    const titled = await createProduct("CAT-3", {
      catalogTitle: "Zərif üzük",
    });
    const legacy = await db!.product.create({
      data: {
        ...scope,
        code: "CAT-LEGACY",
        name: "Legacy",
        category: "Ring",
        purity: 585,
        weight: "1",
        acquisitionCost: "1",
        acquisitionCurrency: "AZN",
      },
    });
    expect([shown.visible, hidden.visible, titled.visible]).toEqual([
      true,
      false,
      true,
    ]);
    expect(legacy.catalogVisible).toBe(false);
    const ids = await publicIds();
    expect(ids).toContain(shown.publicId);
    expect(ids).toContain(titled.publicId);
    expect(ids).not.toContain(hidden.publicId);
    expect(ids).not.toContain(legacy.catalogPublicId);

    const detail = await send("GET", `/products/${titled.id}`);
    expect(detail.json()).toMatchObject({
      catalog: {
        visible: true,
        title: "Zərif üzük",
        path: `/${slug}/p/${titled.publicId}`,
      },
    });
    const found = (await publicList()).items.find(
      ({ publicId }) => publicId === titled.publicId,
    );
    expect(found).toMatchObject({
      title: "Zərif üzük",
      category: { code: "RING" },
      purity: 585,
      weight: "2.345",
    });
  });

  test("public responses carry only allowed fields and no private values", async () => {
    await createProduct("CAT-PRIV");
    const responses = [
      await publicGet(`/${slug}`),
      await publicGet(`/${slug}/products`),
    ];
    const page = responses[1]!.json<PublicProductPage>();
    responses.push(
      await publicGet(`/${slug}/products/${page.items[0]!.publicId}`),
    );
    for (const response of responses) {
      expect(response.statusCode).toBe(200);
      expect(response.headers["cache-control"]).toBe("public, max-age=60");
      const text = response.body + JSON.stringify(response.headers);
      for (const value of Object.values(marker))
        expect(text).not.toContain(value);
      expect(text).not.toContain(scope.organizationId);
      expect(text).not.toContain(scope.storeId);
    }
    for (const item of page.items) {
      for (const key of Object.keys(item)) expect(publicKeys).toContain(key);
      expect(item).not.toHaveProperty("price");
    }
    const store = responses[0]!.json<PublicStore>();
    expect(store).toMatchObject({
      slug,
      name: "Qızıl Ev",
      address: "Nizami küç. 10, Bakı",
      phone: "+994501234567",
      whatsapp: "+994501234567",
      indexable: false,
    });
    expect(store).not.toHaveProperty("mapUrl");
    expect(store.categories.map(({ code }) => code)).toEqual(["RING"]);
    // Searching private text finds nothing; public text and labels do.
    expect((await publicList(`?q=${marker.name}`)).items).toEqual([]);
    expect((await publicList(`?q=${marker.code}`)).items).toEqual([]);
    expect((await publicList(`?q=zərif`)).items).toHaveLength(1);
    expect((await publicList(`?q=кольцо`)).items.length).toBeGreaterThan(1);
  });

  test("store settings switch prices, weight and purity for the whole catalog", async () => {
    expect((await saveSettings({ showPrice: true })).statusCode).toBe(200);
    let items = (await publicList()).items;
    const priced = items.filter((item) => item.price);
    expect(priced.length).toBeGreaterThan(0);
    expect(priced[0]!.price).toEqual({ amount: "777.55", currency: "AZN" });
    expect(
      (
        await saveSettings({
          showPrice: false,
          showWeight: false,
          showPurity: false,
        })
      ).statusCode,
    ).toBe(200);
    const body = (await publicGet(`/${slug}/products`)).body;
    expect(body).not.toContain("777.55");
    expect(body).not.toContain('"price"');
    items = (await publicList()).items;
    for (const item of items) {
      expect(item).not.toHaveProperty("weight");
      expect(item).not.toHaveProperty("purity");
    }
    expect((await saveSettings()).statusCode).toBe(200);
  });

  test("sale removes an item, a return restores it only when the owner's choice allows", async () => {
    const kept = await createProduct("CAT-SALE-1");
    const optedOut = await createProduct("CAT-SALE-2");
    // Only the owner changes a product's catalog choice.
    expect(
      (
        await send(
          "PATCH",
          `/products/${optedOut.id}/catalog`,
          { catalogVisible: false },
          { auth: staff },
        )
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await send("PATCH", `/products/${optedOut.id}/catalog`, {
          catalogVisible: false,
        })
      ).statusCode,
    ).toBe(204);
    expect(await publicIds()).not.toContain(optedOut.publicId);

    for (const product of [kept, optedOut]) {
      const sale = await send("POST", "/sales", {
        productId: product.id,
        saleAmount: "5000",
      });
      expect(sale.statusCode, sale.body).toBe(201);
      const { id: saleId } = sale.json<SaleResult>();
      expect(await publicIds()).not.toContain(product.publicId);
      expect(
        (await publicGet(`/${slug}/products/${product.publicId}`)).statusCode,
      ).toBe(404);
      const input = {
        items: [{ productId: product.id, resellable: true }],
        reason: "Returned",
        returnDate: bakuDay.format(new Date()),
        payments: { refunds: [{ amount: "5000" }] },
      };
      const preview = await send(
        "POST",
        `/sales/${saleId}/returns/preview`,
        input,
      );
      expect(preview.statusCode, preview.body).toBe(200);
      const saved = await send("POST", `/sales/${saleId}/returns`, {
        ...input,
        confirmation: preview.json<SaleReturnQuote>().confirmation,
      });
      expect(saved.statusCode, saved.body).toBe(201);
    }
    const ids = await publicIds();
    expect(ids).toContain(kept.publicId);
    expect(ids).not.toContain(optedOut.publicId);
  });

  test("repair, unavailable and other stores' items never appear", async () => {
    const repair = await createProduct("CAT-REPAIR");
    const unavailable = await createProduct("CAT-UNAVAILABLE");
    await db!.product.update({
      where: { organizationId_storeId_id: { ...scope, id: repair.id } },
      data: { status: "IN_REPAIR" },
    });
    await db!.product.update({
      where: { organizationId_storeId_id: { ...scope, id: unavailable.id } },
      data: { status: "UNAVAILABLE" },
    });
    const other = await db!.product.create({
      data: {
        ...scope,
        storeId: secondStore,
        code: "CAT-OTHER-STORE",
        name: "Other",
        category: "Ring",
        purity: 585,
        weight: "1",
        acquisitionCost: "1",
        acquisitionCurrency: "AZN",
        catalogVisible: true,
      },
    });
    const ids = await publicIds();
    for (const id of [
      repair.publicId,
      unavailable.publicId,
      other.catalogPublicId,
    ]) {
      expect(ids).not.toContain(id);
      expect((await publicGet(`/${slug}/products/${id}`)).statusCode).toBe(404);
    }
  });

  test("query input is validated and pages are stable", async () => {
    expect((await publicGet(`/${slug}/products?limit=500`)).statusCode).toBe(
      400,
    );
    expect(
      (await publicGet(`/${slug}/products?q=${"x".repeat(61)}`)).statusCode,
    ).toBe(400);
    expect((await publicGet(`/${slug}/products?cursor=bad!`)).statusCode).toBe(
      400,
    );
    expect(
      (await publicGet(`/${slug}/products?category=not-a-uuid`)).statusCode,
    ).toBe(400);
    await db!.product.createMany({
      data: Array.from({ length: 26 }, (_, index) => ({
        ...scope,
        code: `CAT-PAGE-${index}`,
        name: "Page",
        category: "Ring",
        purity: 585,
        weight: "1",
        acquisitionCost: "1",
        acquisitionCurrency: "AZN",
        catalogVisible: true,
      })),
    });
    const first = await publicList();
    expect(first.items).toHaveLength(24);
    expect(first.nextCursor).toBeTruthy();
    const second = await publicList(`?cursor=${first.nextCursor}`);
    const seen = new Set(first.items.map(({ publicId }) => publicId));
    for (const item of second.items)
      expect(seen.has(item.publicId)).toBe(false);
  });

  test("images are re-encoded without metadata and only for visible items", async () => {
    const product = await createProduct("CAT-PHOTO");
    const key = photoDirectory(scope, product.id) + randomUUID();
    const original = await sharp({
      create: { width: 2400, height: 1800, channels: 3, background: "#b08d57" },
    })
      .jpeg()
      .withExif({
        IFD0: { Copyright: "PRIVATE-EXIF" },
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "40/1 22/1 0/1" },
      })
      .toBuffer();
    expect((await sharp(original).metadata()).exif).toBeDefined();
    objects.set(key, new Uint8Array(original));
    await db!.product.update({
      where: { organizationId_storeId_id: { ...scope, id: product.id } },
      data: {
        photoObjectKey: key,
        photoContentType: "image/jpeg",
        photoSize: original.byteLength,
      },
    });
    const item = (await publicList()).items.find(
      ({ publicId }) => publicId === product.publicId,
    ) as PublicProduct;
    expect(item.image).toMatch(/^[\w-]{16}$/);
    expect(JSON.stringify(item)).not.toContain(key);
    const image = await publicGet(
      `/${slug}/products/${product.publicId}/image/480?v=${item.image}`,
    );
    expect(image.statusCode).toBe(200);
    expect(image.headers["content-type"]).toBe("image/webp");
    const meta = await sharp(image.rawPayload).metadata();
    expect(meta.width).toBe(480);
    expect(meta.exif).toBeUndefined();
    expect(image.rawPayload.includes("PRIVATE-EXIF")).toBe(false);
    expect(
      (await publicGet(`/${slug}/products/${product.publicId}/image/333`))
        .statusCode,
    ).toBe(404);
    const etag = image.headers.etag as string;
    const cached = await app.inject({
      method: "GET",
      url: `/api/v1/public/catalogs/${slug}/products/${product.publicId}/image/480`,
      headers: { "if-none-match": etag },
    });
    expect(cached.statusCode).toBe(304);
    await send("PATCH", `/products/${product.id}/catalog`, {
      catalogVisible: false,
    });
    expect(
      (await publicGet(`/${slug}/products/${product.publicId}/image/480`))
        .statusCode,
    ).toBe(404);
  });

  test("public routes are rate limited per visitor", async () => {
    const limited = await buildApp({
      publicCatalog: { db: db!, rateLimit: 2, proxySecret: "s".repeat(32) },
    });
    try {
      const hit = (headers: Record<string, string> = {}) =>
        limited.inject({
          method: "GET",
          url: `/api/v1/public/catalogs/${slug}`,
          headers,
        });
      expect((await hit()).statusCode).toBe(200);
      expect((await hit()).statusCode).toBe(200);
      const blocked = await hit();
      expect(blocked.statusCode).toBe(429);
      expect(blocked.json()).toMatchObject({ code: "RATE_LIMITED" });
      // A trusted catalog server passes the visitor address; a forged header is ignored.
      const visitor = {
        "x-catalog-proxy-secret": "s".repeat(32),
        "x-catalog-client-ip": "203.0.113.7",
      };
      expect((await hit(visitor)).statusCode).toBe(200);
      expect(
        (await hit({ ...visitor, "x-catalog-proxy-secret": "wrong" }))
          .statusCode,
      ).toBe(429);
    } finally {
      await limited.close();
    }
  });
});
