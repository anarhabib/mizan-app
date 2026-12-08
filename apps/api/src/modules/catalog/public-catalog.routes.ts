import { createHash, timingSafeEqual } from "node:crypto";
import rateLimit from "@fastify/rate-limit";
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from "fastify";
import { publicImageSizes, type PublicImageSize } from "@mizan/contracts";
import type { Prisma } from "@mizan/database";
import type { ProductPhotoStorage } from "../products/product.storage.js";
import { imageVersion, publicImage } from "./catalog-images.js";
import {
  PublicBadRequest,
  PublicNotFound,
  getPublicProduct,
  getPublicStore,
  listPublicProducts,
  publicImageKey,
} from "./public-catalog.service.js";

export interface PublicCatalogOptions {
  db?: Prisma.TransactionClient;
  storage?: ProductPhotoStorage;
  /**
   * Shared secret sent by the catalog server. With it, the server may pass the
   * visitor address, so the limit applies per visitor rather than per edge.
   */
  proxySecret?: string;
  /** Requests per minute per visitor. */
  rateLimit?: number;
}

const notFound = { code: "NOT_FOUND", message: "Not found." } as const;
const badRequest = { code: "INVALID_REQUEST", message: "Invalid request." };
// Sold or hidden items must disappear quickly, so nothing is cached longer.
const cacheControl = "public, max-age=60";

function sameSecret(a: string, b: string) {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

function onlyKeys(query: unknown, allowed: string[]) {
  const keys = Object.keys((query ?? {}) as object);
  if (keys.some((key) => !allowed.includes(key))) throw new PublicBadRequest();
  for (const key of keys) {
    if (typeof (query as Record<string, unknown>)[key] !== "string")
      throw new PublicBadRequest();
  }
}

type SlugParams = { slug: string };

// Public, unauthenticated, GET-only routes. Registered outside the protected
// scope so they share neither its auth hooks nor its no-store header.
export const publicCatalogRoutes: FastifyPluginAsync<
  PublicCatalogOptions
> = async (app, options) => {
  const { db, storage, proxySecret } = options;
  await app.register(rateLimit, {
    max: options.rateLimit ?? 120,
    timeWindow: "1 minute",
    keyGenerator(request) {
      const secret = request.headers["x-catalog-proxy-secret"];
      const visitor = request.headers["x-catalog-client-ip"];
      if (
        proxySecret &&
        typeof secret === "string" &&
        typeof visitor === "string" &&
        visitor.length <= 64 &&
        sameSecret(secret, proxySecret)
      )
        return `visitor:${visitor}`;
      return request.ip;
    },
    errorResponseBuilder: (_request, context) => ({
      statusCode: context.statusCode,
      code: "RATE_LIMITED",
      message: "Too many requests.",
    }),
  });

  app.addHook("onRequest", async (_request, reply) => {
    reply.header("X-Content-Type-Options", "nosniff");
    reply.header("X-Robots-Tag", "noindex");
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof PublicNotFound)
      return reply
        .code(404)
        .header("Cache-Control", cacheControl)
        .send(notFound);
    const { statusCode, code } = error as {
      statusCode?: number;
      code?: string;
    };
    if (statusCode === 429)
      return reply.code(429).header("Cache-Control", "no-store").send({
        code: "RATE_LIMITED",
        message: "Too many requests.",
      });
    if (error instanceof PublicBadRequest || code?.startsWith("FST_ERR_"))
      return reply.code(400).send(badRequest);
    request.log.error(
      { errorType: error instanceof Error ? error.name : typeof error },
      "Public catalog request failed",
    );
    return reply
      .code(503)
      .header("Cache-Control", "no-store")
      .send({ code: "UNAVAILABLE", message: "Try again later." });
  });

  function database() {
    if (!db) throw new PublicNotFound();
    return db;
  }
  function json(reply: FastifyReply) {
    return reply.header("Cache-Control", cacheControl);
  }

  const base = "/public/catalogs/:slug";
  app.get<{ Params: SlugParams }>(base, async (request, reply) => {
    onlyKeys(request.query, []);
    return json(reply).send(
      await getPublicStore(database(), request.params.slug),
    );
  });
  app.get<{
    Params: SlugParams;
    Querystring: { category?: string; q?: string; cursor?: string };
  }>(`${base}/products`, async (request, reply) => {
    onlyKeys(request.query, ["category", "q", "cursor"]);
    return json(reply).send(
      await listPublicProducts(database(), request.params.slug, request.query),
    );
  });
  app.get<{ Params: SlugParams & { publicId: string } }>(
    `${base}/products/:publicId`,
    async (request, reply) => {
      onlyKeys(request.query, []);
      return json(reply).send(
        await getPublicProduct(
          database(),
          request.params.slug,
          request.params.publicId,
        ),
      );
    },
  );

  async function sendImage(
    request: FastifyRequest<{ Querystring: { v?: string } }>,
    reply: FastifyReply,
    key: string,
    rawSize: string,
  ) {
    onlyKeys(request.query, ["v"]);
    const size = Number(rawSize) as PublicImageSize;
    if (!publicImageSizes.includes(size)) throw new PublicNotFound();
    const etag = `"${imageVersion(key)}-${size}"`;
    reply
      .header("Cache-Control", cacheControl)
      .header("ETag", etag)
      .header("Content-Security-Policy", "default-src 'none'");
    if (request.headers["if-none-match"] === etag)
      return reply.code(304).send();
    const bytes = await publicImage(storage, key, size, () =>
      request.log.warn("Catalog image copy was not saved"),
    );
    if (!bytes) throw new PublicNotFound();
    return reply.type("image/webp").send(Buffer.from(bytes));
  }

  app.get<{
    Params: SlugParams & { publicId: string; size: string };
    Querystring: { v?: string };
  }>(`${base}/products/:publicId/image/:size`, async (request, reply) => {
    const key = await publicImageKey(database(), request.params.slug, {
      kind: "product",
      publicId: request.params.publicId,
    });
    return sendImage(request, reply, key, request.params.size);
  });
  app.get<{
    Params: SlugParams & { asset: string; size: string };
    Querystring: { v?: string };
  }>(`${base}/:asset/:size`, async (request, reply) => {
    const { asset } = request.params;
    if (asset !== "logo" && asset !== "cover") throw new PublicNotFound();
    const key = await publicImageKey(database(), request.params.slug, {
      kind: asset,
    });
    return sendImage(request, reply, key, request.params.size);
  });
};
