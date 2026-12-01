import type { ReactElement } from "react";
import { renderToString } from "react-dom/server.browser";
import {
  maxPublicSearchLength,
  type PublicProductPage,
  type PublicStore,
} from "@mizan/contracts";
import {
  NotFound,
  Unavailable,
  fetchImage,
  fetchProduct,
  fetchProducts,
  fetchStore,
  type ApiContext,
  type CatalogEnv,
} from "./api";
import { locales, readLocale, translator, type Locale } from "./i18n";
import { productTitle } from "./format";
import {
  Document,
  MessagePage,
  ProductPage,
  ProductTile,
  StorePage,
  productHref,
  storeHref,
  type Head,
  type PageContext,
} from "./pages";

export interface Env extends CatalogEnv {
  /** Cloudflare Pages static assets binding. */
  ASSETS?: { fetch(request: Request): Promise<Response> };
}

type Manifest = Record<string, { file: string; css?: string[] }>;
// Written by the client build, which always runs first.
const manifests = import.meta.glob<Manifest>("../dist/.vite/manifest.json", {
  eager: true,
  import: "default",
});
const entry = Object.values(manifests)[0]?.["src/client.ts"];
const assets = {
  css: (entry?.css ?? []).map((file) => `/${file}`),
  js: entry ? `/${entry.file}` : undefined,
};

const securityHeaders: Record<string, string> = {
  "Content-Security-Policy": [
    "default-src 'none'",
    "img-src 'self' data:",
    "style-src 'self'",
    // React writes view-transition names as style attributes.
    "style-src-attr 'unsafe-inline'",
    "font-src 'self'",
    "script-src 'self'",
    "connect-src 'self'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; "),
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

// Sold or hidden items must disappear quickly, matching the API's 60 seconds.
const cacheControl = "public, max-age=60";

function html(
  element: ReactElement,
  status: number,
  locale: Locale,
  cache = cacheControl,
) {
  return new Response(`<!doctype html>${renderToString(element)}`, {
    status,
    headers: {
      ...securityHeaders,
      "Content-Type": "text/html; charset=utf-8",
      "Content-Language": locale,
      "Cache-Control": cache,
    },
  });
}

function storeIcon(store: PublicStore) {
  return store.logo
    ? `/${store.slug}/media/logo/480?v=${store.logo}`
    : undefined;
}

function absolute(origin: string, path: string) {
  return new URL(path, origin).href;
}

function storeHead(
  store: PublicStore,
  context: PageContext,
  params: { category?: string; q?: string; cursor?: string },
): Head {
  const { t, origin, locale } = context;
  const category = params.category;
  const image = store.cover
    ? `/${store.slug}/media/cover/1600?v=${store.cover}`
    : store.logo
      ? `/${store.slug}/media/logo/480?v=${store.logo}`
      : undefined;
  return {
    title: store.name,
    description:
      store.description ?? t("storeDescriptionFallback", { store: store.name }),
    canonical: absolute(origin, storeHref(store.slug, locale, { category })),
    image: image && absolute(origin, image),
    indexable: store.indexable && !params.q && !params.cursor,
    icon: storeIcon(store),
    alternates: Object.fromEntries(
      locales.map((code) => [
        code,
        absolute(origin, storeHref(store.slug, code, { category })),
      ]),
    ) as Record<Locale, string>,
  };
}

function readQuery(url: URL) {
  const value = (key: string, max: number) => {
    const raw = url.searchParams.get(key)?.trim();
    return raw ? raw.slice(0, max) : undefined;
  };
  return {
    category: value("category", 40),
    q: value("q", maxPublicSearchLength),
    cursor: value("cursor", 120),
  };
}

async function storePage(
  api: ApiContext,
  context: PageContext,
  slug: string,
  url: URL,
) {
  const params = readQuery(url);
  const [store, page] = await Promise.all([
    fetchStore(api, slug),
    // An outdated cursor or category shows an empty result, not an error page.
    fetchProducts(api, slug, params).catch((error: unknown) => {
      if (error instanceof NotFound) return { items: [] } as PublicProductPage;
      throw error;
    }),
  ]);
  if (url.searchParams.get("fragment") === "1") {
    const body = renderToString(
      <>
        {page.items.map((product) => (
          <ProductTile
            key={product.publicId}
            slug={store.slug}
            product={product}
            context={context}
          />
        ))}
      </>,
    );
    return new Response(body, {
      headers: {
        ...securityHeaders,
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": cacheControl,
        ...(page.nextCursor && {
          "X-Next-Page": storeHref(store.slug, context.locale, {
            category: params.category,
            q: params.q,
            cursor: page.nextCursor,
          }),
        }),
      },
    });
  }
  return html(
    <Document context={context} head={storeHead(store, context, params)}>
      <StorePage view={{ store, page, ...params }} context={context} />
    </Document>,
    200,
    context.locale,
  );
}

async function productPage(
  api: ApiContext,
  context: PageContext,
  slug: string,
  publicId: string,
) {
  const store = await fetchStore(api, slug);
  const { t, locale, origin } = context;
  try {
    const product = await fetchProduct(api, slug, publicId);
    const title = productTitle(product, locale);
    const canonical = absolute(origin, productHref(slug, publicId, locale));
    const head: Head = {
      title: `${title} — ${store.name}`,
      description: t("productDescription", { title, store: store.name }),
      canonical,
      image: product.image
        ? absolute(
            origin,
            `/${slug}/media/p/${publicId}/1600?v=${product.image}`,
          )
        : undefined,
      indexable: store.indexable,
      icon: storeIcon(store),
      alternates: Object.fromEntries(
        locales.map((code) => [
          code,
          absolute(origin, productHref(slug, publicId, code)),
        ]),
      ) as Record<Locale, string>,
    };
    return html(
      <Document context={context} head={head}>
        <ProductPage
          store={store}
          product={product}
          context={context}
          url={canonical}
        />
      </Document>,
      200,
      locale,
    );
  } catch (error) {
    if (!(error instanceof NotFound)) throw error;
    // Sold, hidden or unknown: the same answer, with a way back.
    return html(
      <Document
        context={context}
        head={{
          title: `${t("unavailableTitle")} — ${store.name}`,
          description: t("unavailableText"),
          canonical: absolute(origin, storeHref(slug, locale)),
          indexable: false,
        }}
      >
        <MessagePage
          store={store}
          context={context}
          title={t("unavailableTitle")}
          text={t("unavailableText")}
          action={{ href: storeHref(slug, locale), label: t("back") }}
        />
      </Document>,
      404,
      locale,
    );
  }
}

const imageSizes = new Set(["480", "960", "1600"]);
const idPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

async function media(
  api: ApiContext,
  request: Request,
  slug: string,
  rest: string[],
) {
  let path: string | undefined;
  if (rest[0] === "p" && rest.length === 3 && idPattern.test(rest[1]!))
    path = `/${slug}/products/${rest[1]}/image/${rest[2]}`;
  else if ((rest[0] === "logo" || rest[0] === "cover") && rest.length === 2)
    path = `/${slug}/${rest[0]}/${rest[1]}`;
  if (!path || !imageSizes.has(rest.at(-1)!))
    return new Response(null, { status: 404 });
  const upstream = await fetchImage(
    api,
    path,
    request.headers.get("if-none-match"),
  );
  const headers = new Headers({
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": upstream.headers.get("cache-control") ?? cacheControl,
  });
  for (const name of ["content-type", "etag"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (upstream.status === 200 || upstream.status === 304)
    return new Response(upstream.status === 304 ? null : upstream.body, {
      status: upstream.status,
      headers,
    });
  return new Response(null, {
    status: upstream.status === 429 ? 429 : 404,
    headers: { "Cache-Control": "no-store" },
  });
}

export async function handle(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  if (request.method !== "GET" && request.method !== "HEAD")
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  if (url.pathname.startsWith("/assets/") && env.ASSETS)
    return env.ASSETS.fetch(request);
  if (url.pathname === "/robots.txt")
    // Crawling is allowed so pages can state their own robots policy.
    return new Response("User-agent: *\nAllow: /\n", {
      headers: { "Content-Type": "text/plain", "Cache-Control": cacheControl },
    });

  const locale = readLocale(url.searchParams.get("lang"));
  const t = translator(locale);
  const context: PageContext = { locale, t, origin: url.origin, assets };
  const api: ApiContext = {
    env,
    visitor: request.headers.get("cf-connecting-ip") ?? undefined,
  };
  const segments = url.pathname.split("/").filter(Boolean);
  const [slug, kind, ...rest] = segments;

  const notFound = () =>
    html(
      <Document
        context={context}
        head={{
          title: t("notFoundTitle"),
          description: t("notFoundText"),
          canonical: url.origin,
          indexable: false,
        }}
      >
        <MessagePage
          context={context}
          title={t("notFoundTitle")}
          text={t("notFoundText")}
        />
      </Document>,
      404,
      locale,
    );

  try {
    if (!slug || !/^[a-z0-9-]{3,40}$/.test(slug)) return notFound();
    if (!env.API_ORIGIN) throw new Unavailable();
    if (segments.length === 1) return await storePage(api, context, slug, url);
    if (kind === "p" && rest.length === 1 && idPattern.test(rest[0]!))
      return await productPage(api, context, slug, rest[0]!);
    if (kind === "media") return await media(api, request, slug, rest);
    return notFound();
  } catch (error) {
    if (error instanceof NotFound) return notFound();
    if (kind === "media") return new Response(null, { status: 503 });
    return html(
      <Document
        context={context}
        head={{
          title: t("errorTitle"),
          description: t("errorText"),
          canonical: url.origin,
          indexable: false,
        }}
      >
        <MessagePage
          context={context}
          title={t("errorTitle")}
          text={t("errorText")}
          action={{ href: url.pathname + url.search, label: t("retry") }}
        />
      </Document>,
      503,
      locale,
      "no-store",
    );
  }
}

export default {
  fetch: (request: Request, env: Env) => handle(request, env),
};
