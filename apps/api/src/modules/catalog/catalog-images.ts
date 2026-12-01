import { createHash } from "node:crypto";
import sharp from "sharp";
import type { PublicImageSize } from "@mizan/contracts";
import type { ProductPhotoStorage } from "../products/product.storage.js";

const maxOriginalBytes = 6 * 1024 * 1024;
const maxCacheBytes = 48 * 1024 * 1024;

/** Opaque version token: changes when the object changes, reveals nothing about the key. */
export function imageVersion(key: string) {
  return createHash("sha256").update(key).digest("base64url").slice(0, 16);
}

// Processed copies are kept in memory (bounded). They are cheap to rebuild,
// and keeping them out of Storage means there is nothing public to clean up.
const cache = new Map<string, Uint8Array>();
let cacheBytes = 0;
const inflight = new Map<string, Promise<Uint8Array | null>>();

function remember(id: string, bytes: Uint8Array) {
  cache.set(id, bytes);
  cacheBytes += bytes.byteLength;
  for (const [oldest, value] of cache) {
    if (cacheBytes <= maxCacheBytes) break;
    cache.delete(oldest);
    cacheBytes -= value.byteLength;
  }
}

/**
 * Re-encodes a private original as WebP: applies orientation, strips all
 * metadata (EXIF, GPS, ICC comments) and never upscales.
 */
export async function processImage(original: Uint8Array, size: number) {
  return new Uint8Array(
    await sharp(original, { limitInputPixels: 50_000_000, failOn: "error" })
      .rotate()
      .resize({
        width: size,
        height: size,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer(),
  );
}

export async function publicImage(
  storage: ProductPhotoStorage | undefined,
  key: string,
  size: PublicImageSize,
): Promise<Uint8Array | null> {
  if (!storage?.read) return null;
  const id = `${key}:${size}`;
  const cached = cache.get(id);
  if (cached) {
    cache.delete(id);
    cache.set(id, cached);
    return cached;
  }
  let pending = inflight.get(id);
  if (!pending) {
    pending = (async () => {
      const original = await storage.read!(key, maxOriginalBytes);
      if (!original) return null;
      const bytes = await processImage(original, size);
      remember(id, bytes);
      return bytes;
    })().finally(() => inflight.delete(id));
    inflight.set(id, pending);
  }
  return pending;
}
