import { randomUUID } from "node:crypto";
import { Prisma } from "@mizan/database";
import type {
  ProductCatalogInput,
  StoreCatalogInput,
  StoreCatalogSettings,
} from "@mizan/contracts";
import { AccessError } from "../access/access.errors.js";
import { uuidPattern, type AccessContext } from "../access/access.service.js";
import type { OrganizationDatabase } from "../access/organization-owner.js";
import { lockProductOwner } from "../products/product.service.js";
import type { ProductPhotoStorage } from "../products/product.storage.js";

export type CatalogAsset = "logo" | "cover";
const assetColumn = {
  logo: "logoObjectKey",
  cover: "coverObjectKey",
} as const;

type Scope = Pick<AccessContext, "organizationId" | "storeId">;

function scope({ organizationId, storeId }: Scope) {
  return { organizationId, storeId };
}

/** Storage prefix for a store's catalog branding, separate from product photos. */
export function catalogAssetDirectory(
  { organizationId, storeId }: Scope,
  asset: CatalogAsset,
) {
  return [organizationId, storeId, "catalog", asset, ""].join("/");
}

export function scopedCatalogAssetKey(
  store: Scope,
  asset: CatalogAsset,
  key?: string | null,
) {
  const directory = catalogAssetDirectory(store, asset);
  return key?.startsWith(directory) &&
    uuidPattern.test(key.slice(directory.length))
    ? key
    : undefined;
}

const settingsFields = {
  slug: true,
  enabled: true,
  indexable: true,
  showPrice: true,
  showWeight: true,
  showPurity: true,
  displayName: true,
  description: true,
  phone: true,
  whatsapp: true,
  address: true,
  openingHours: true,
  mapUrl: true,
  instagramUrl: true,
  logoObjectKey: true,
  coverObjectKey: true,
} as const;

export async function getCatalogSettings(
  db: Prisma.TransactionClient,
  access: AccessContext,
): Promise<StoreCatalogSettings> {
  const store = await db.store.findUnique({
    where: {
      organizationId_id: {
        organizationId: access.organizationId,
        id: access.storeId,
      },
    },
    select: { name: true, catalog: { select: settingsFields } },
  });
  if (!store) throw new AccessError("ACCESS_DENIED");
  const row = store.catalog;
  return {
    slug: row?.slug ?? null,
    enabled: row?.enabled ?? false,
    indexable: row?.indexable ?? false,
    showPrice: row?.showPrice ?? false,
    showWeight: row?.showWeight ?? true,
    showPurity: row?.showPurity ?? true,
    displayName: row?.displayName ?? null,
    description: row?.description ?? null,
    phone: row?.phone ?? null,
    whatsapp: row?.whatsapp ?? null,
    address: row?.address ?? null,
    openingHours: row?.openingHours ?? null,
    mapUrl: row?.mapUrl ?? null,
    instagramUrl: row?.instagramUrl ?? null,
    hasLogo: Boolean(row?.logoObjectKey),
    hasCover: Boolean(row?.coverObjectKey),
    storeName: store.name,
  };
}

export async function saveCatalogSettings(
  db: OrganizationDatabase,
  access: AccessContext,
  input: StoreCatalogInput,
) {
  try {
    return await db.$transaction(async (tx) => {
      const current = await lockProductOwner(tx, access);
      const existing = await tx.storeCatalog.findUnique({
        where: { organizationId_storeId: scope(current) },
        select: { slug: true },
      });
      // Printed QR codes depend on the address, so it is set once.
      if (existing && existing.slug !== input.slug)
        throw new AccessError("INVALID_CATALOG", "slug");
      await tx.storeCatalog.upsert({
        where: { organizationId_storeId: scope(current) },
        create: { ...scope(current), ...input },
        update: { ...input },
      });
      return getCatalogSettings(tx, current);
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    )
      throw new AccessError("CATALOG_SLUG_CONFLICT", "slug");
    throw error;
  }
}

export async function updateProductCatalog(
  db: OrganizationDatabase,
  access: AccessContext,
  id: string,
  input: ProductCatalogInput,
) {
  if (!uuidPattern.test(id)) throw new AccessError("PRODUCT_NOT_FOUND");
  await db.$transaction(async (tx) => {
    const current = await lockProductOwner(tx, access);
    const { count } = await tx.product.updateMany({
      where: { ...scope(current), id: id.toLowerCase() },
      data: input,
    });
    if (count === 0) throw new AccessError("PRODUCT_NOT_FOUND");
  });
}

async function requireCatalog(tx: Prisma.TransactionClient, store: Scope) {
  const row = await tx.storeCatalog.findUnique({
    where: { organizationId_storeId: scope(store) },
    select: { logoObjectKey: true, coverObjectKey: true },
  });
  // Branding belongs to a saved catalog, so the slug exists first.
  if (!row) throw new AccessError("INVALID_CATALOG", "slug");
  return row;
}

export async function startCatalogAssetUpload(
  db: OrganizationDatabase,
  storage: ProductPhotoStorage | undefined,
  access: AccessContext,
  asset: CatalogAsset,
) {
  if (!storage) throw new AccessError("PHOTO_UNAVAILABLE");
  await db.$transaction(async (tx) => {
    const current = await lockProductOwner(tx, access);
    await requireCatalog(tx, current);
  });
  const uploadId = randomUUID();
  const uploadUrl = await storage.signUpload(
    catalogAssetDirectory(access, asset) + uploadId,
  );
  return { uploadId, uploadUrl };
}

const assetTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const maxAssetSize = 5 * 1024 * 1024;

export async function confirmCatalogAsset(
  db: OrganizationDatabase,
  storage: ProductPhotoStorage | undefined,
  access: AccessContext,
  asset: CatalogAsset,
  uploadId: unknown,
) {
  if (!storage) throw new AccessError("PHOTO_UNAVAILABLE");
  if (typeof uploadId !== "string" || !uuidPattern.test(uploadId))
    throw new AccessError("PHOTO_CONFLICT");
  const key = catalogAssetDirectory(access, asset) + uploadId.toLowerCase();
  const metadata = await storage.inspect(key);
  if (
    !metadata ||
    !assetTypes.has(metadata.contentType) ||
    metadata.size <= 0 ||
    metadata.size > maxAssetSize
  )
    throw new AccessError("PHOTO_CONFLICT");
  return db.$transaction(async (tx) => {
    const current = await lockProductOwner(tx, access);
    await requireCatalog(tx, current);
    // Replacing keeps the old object in Storage; it is no longer served.
    await tx.storeCatalog.update({
      where: { organizationId_storeId: scope(current) },
      data: { [assetColumn[asset]]: key },
    });
    return getCatalogSettings(tx, current);
  });
}

export async function removeCatalogAsset(
  db: OrganizationDatabase,
  access: AccessContext,
  asset: CatalogAsset,
) {
  return db.$transaction(async (tx) => {
    const current = await lockProductOwner(tx, access);
    await requireCatalog(tx, current);
    await tx.storeCatalog.update({
      where: { organizationId_storeId: scope(current) },
      data: { [assetColumn[asset]]: null },
    });
    return getCatalogSettings(tx, current);
  });
}
