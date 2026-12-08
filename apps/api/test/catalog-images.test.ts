import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";
import { publicImage } from "../src/modules/catalog/catalog-images.js";
import {
  createProductPhotoStorage,
  type ProductPhotoStorage,
} from "../src/modules/products/product.storage.js";

const original = () =>
  sharp({
    create: { width: 1200, height: 900, channels: 3, background: "#caa" },
  })
    .jpeg()
    .toBuffer();

function memoryStorage(objects: Map<string, Uint8Array>) {
  return {
    read: vi.fn(async (key: string) => objects.get(key) ?? null),
    write: vi.fn(async (key: string, bytes: Uint8Array) => {
      objects.set(key, bytes);
    }),
  };
}
const asStorage = (storage: object) => storage as ProductPhotoStorage;

// The in-memory cache is shared by the module, so each test uses its own key.
describe("catalog image copies", () => {
  it("saves the resized copy next to the untouched original", async () => {
    const source = await original();
    const objects = new Map<string, Uint8Array>([["save/photo", source]]);
    const storage = memoryStorage(objects);

    const bytes = await publicImage(asStorage(storage), "save/photo", 480);

    expect(objects.get("catalog-copies/v1/480/save/photo")).toBe(bytes);
    expect(objects.get("save/photo")).toBe(source);
    expect((await sharp(bytes!).metadata()).width).toBe(480);
  });

  it("serves a saved copy without reading the original", async () => {
    const copy = new Uint8Array([1, 2, 3]);
    const storage = memoryStorage(
      new Map([["catalog-copies/v1/960/saved/photo", copy]]),
    );

    await expect(
      publicImage(asStorage(storage), "saved/photo", 960),
    ).resolves.toBe(copy);

    expect(storage.read).toHaveBeenCalledTimes(1);
    expect(storage.write).not.toHaveBeenCalled();
  });

  it("still serves the photo when the copy cannot be read or saved", async () => {
    const source = await original();
    const onCopyError = vi.fn();
    const storage = {
      read: async (key: string) => {
        if (key.startsWith("catalog-copies/")) throw new Error("down");
        return source;
      },
      write: async () => {
        throw new Error("down");
      },
    };

    await expect(
      publicImage(asStorage(storage), "broken/photo", 480, onCopyError),
    ).resolves.toBeInstanceOf(Uint8Array);
    await vi.waitFor(() => expect(onCopyError).toHaveBeenCalledOnce());
  });

  it("saves nothing when the original is missing", async () => {
    const storage = memoryStorage(new Map());

    await expect(
      publicImage(asStorage(storage), "missing/photo", 480),
    ).resolves.toBeNull();
    expect(storage.write).not.toHaveBeenCalled();
  });

  it("uploads to the private bucket and may replace a copy", async () => {
    const fetchMock = vi.fn(async () => new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    try {
      await createProductPhotoStorage("https://example.test", "key").write!(
        "catalog-copies/v1/480/a/b",
        new Uint8Array([1]),
      );
      expect(fetchMock).toHaveBeenCalledWith(
        "https://example.test/storage/v1/object/product-photos/catalog-copies/v1/480/a/b",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            "Content-Type": "image/webp",
            "x-upsert": "true",
          }),
        }),
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
