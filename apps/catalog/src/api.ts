import type {
  PublicProduct,
  PublicProductPage,
  PublicStore,
} from "@mizan/contracts";

export interface CatalogEnv {
  /** Origin of the Misqal API, for example https://api.example.com */
  API_ORIGIN: string;
  /** Shared with the API so it can rate limit per visitor. */
  CATALOG_PROXY_SECRET?: string;
}

export class NotFound extends Error {}
export class Unavailable extends Error {}

export interface ApiContext {
  env: CatalogEnv;
  visitor?: string;
}

function headers({ env, visitor }: ApiContext) {
  const result: Record<string, string> = { accept: "application/json" };
  if (env.CATALOG_PROXY_SECRET && visitor) {
    result["x-catalog-proxy-secret"] = env.CATALOG_PROXY_SECRET;
    result["x-catalog-client-ip"] = visitor.slice(0, 64);
  }
  return result;
}

export function apiUrl(env: CatalogEnv, path: string) {
  return new URL(`/api/v1/public/catalogs${path}`, env.API_ORIGIN);
}

async function getJson<T>(context: ApiContext, path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(apiUrl(context.env, path), {
      headers: headers(context),
      // Cloudflare rejects "error". A redirect is not followed and not ok.
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
  } catch {
    throw new Unavailable();
  }
  if (response.status === 404 || response.status === 400) throw new NotFound();
  if (!response.ok) throw new Unavailable();
  return (await response.json()) as T;
}

const slugSegment = (slug: string) => `/${encodeURIComponent(slug)}`;

export function fetchStore(context: ApiContext, slug: string) {
  return getJson<PublicStore>(context, slugSegment(slug));
}

export function fetchProducts(
  context: ApiContext,
  slug: string,
  query: { category?: string; q?: string; cursor?: string },
) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query))
    if (value) params.set(key, value);
  const search = params.size ? `?${params}` : "";
  return getJson<PublicProductPage>(
    context,
    `${slugSegment(slug)}/products${search}`,
  );
}

export function fetchProduct(
  context: ApiContext,
  slug: string,
  publicId: string,
) {
  return getJson<PublicProduct>(
    context,
    `${slugSegment(slug)}/products/${encodeURIComponent(publicId)}`,
  );
}

/** Streams a processed image from the API; the API re-checks visibility. */
export async function fetchImage(
  context: ApiContext,
  path: string,
  ifNoneMatch: string | null,
) {
  const requestHeaders = headers(context);
  if (ifNoneMatch) requestHeaders["if-none-match"] = ifNoneMatch;
  try {
    return await fetch(apiUrl(context.env, path), {
      headers: requestHeaders,
      // Cloudflare rejects "error". A redirect is not followed and not ok.
      redirect: "manual",
      signal: AbortSignal.timeout(15000),
    });
  } catch {
    throw new Unavailable();
  }
}
