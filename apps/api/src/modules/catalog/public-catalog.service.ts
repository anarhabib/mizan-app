import type { Prisma } from "@mizan/database";
import {
  currencyMinorUnits,
  defaultCategoryLabels,
  maxPublicSearchLength,
  parseCatalogSlug,
  publicPageSize,
  type PublicProduct,
  type PublicProductPage,
  type PublicStore,
} from "@mizan/contracts";
import { uuidPattern } from "../access/access.service.js";
import { scopedPhotoKey } from "../products/product.storage.js";
import { imageVersion } from "./catalog-images.js";
import { scopedCatalogAssetKey } from "./catalog.service.js";

export class PublicNotFound extends Error {}
export class PublicBadRequest extends Error {}

type Db = Prisma.TransactionClient;

// The only store columns a public request reads.
const catalogFields = {
  organizationId: true,
  storeId: true,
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
  store: { select: { name: true } },
} as const;

export type ResolvedCatalog = Prisma.StoreCatalogGetPayload<{
  select: typeof catalogFields;
}>;

/** Unknown, malformed and disabled catalogs are indistinguishable. */
export async function resolveCatalog(db: Db, rawSlug: string) {
  const slug = parseCatalogSlug(rawSlug);
  if (!slug || slug !== rawSlug) throw new PublicNotFound();
  const row = await db.storeCatalog.findUnique({
    where: { slug },
    select: catalogFields,
  });
  if (!row?.enabled) throw new PublicNotFound();
  return row;
}

/** The single visibility rule: the owner's choice and the item's actual state. */
function visibleWhere(catalog: ResolvedCatalog) {
  return {
    organizationId: catalog.organizationId,
    storeId: catalog.storeId,
    catalogVisible: true,
    status: "IN_STOCK",
  } satisfies Prisma.ProductWhereInput;
}

function productFields(catalog: ResolvedCatalog) {
  return {
    id: true,
    catalogPublicId: true,
    catalogTitle: true,
    createdAt: true,
    purity: catalog.showPurity,
    weight: catalog.showWeight,
    // Prices are not even read from the database unless the store shows them.
    fixedSellingAmount: catalog.showPrice,
    fixedSellingCurrency: catalog.showPrice,
    photoObjectKey: true,
    category: true,
    productCategory: { select: { code: true, name: true } },
  } as const;
}

type ProductRow = {
  id: string;
  catalogPublicId: string;
  catalogTitle: string | null;
  createdAt: Date;
  purity?: number;
  weight?: Prisma.Decimal;
  fixedSellingAmount?: Prisma.Decimal | null;
  fixedSellingCurrency?: string | null;
  photoObjectKey: string | null;
  category: string;
  productCategory: { code: string | null; name: string } | null;
};

function presentProduct(
  catalog: ResolvedCatalog,
  row: ProductRow,
): PublicProduct {
  const photo = scopedPhotoKey(catalog, row.id, row.photoObjectKey);
  const amount = row.fixedSellingAmount;
  const currency = row.fixedSellingCurrency;
  return {
    publicId: row.catalogPublicId,
    title: row.catalogTitle,
    category: row.productCategory
      ? { code: row.productCategory.code, name: row.productCategory.name }
      : { code: null, name: row.category },
    ...(catalog.showPurity &&
      row.purity !== undefined && { purity: row.purity }),
    ...(catalog.showWeight && row.weight && { weight: row.weight.toFixed(3) }),
    ...(catalog.showPrice &&
      amount &&
      currency && {
        price: {
          amount: amount.toFixed(
            Math.max(amount.decimalPlaces(), currencyMinorUnits(currency)),
          ),
          currency,
        },
      }),
    ...(photo && { image: imageVersion(photo) }),
  };
}

export async function getPublicStore(
  db: Db,
  slug: string,
): Promise<PublicStore> {
  const catalog = await resolveCatalog(db, slug);
  const rows = await db.product.findMany({
    where: { ...visibleWhere(catalog), categoryId: { not: null } },
    distinct: ["categoryId"],
    select: {
      productCategory: {
        select: { id: true, code: true, name: true, sortOrder: true },
      },
    },
  });
  const categories = rows
    .flatMap(({ productCategory }) =>
      productCategory ? [productCategory] : [],
    )
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map(({ id, code, name }) => ({ id, code, name }));
  const logo = scopedCatalogAssetKey(catalog, "logo", catalog.logoObjectKey);
  const cover = scopedCatalogAssetKey(catalog, "cover", catalog.coverObjectKey);
  const optional = {
    description: catalog.description,
    phone: catalog.phone,
    whatsapp: catalog.whatsapp,
    address: catalog.address,
    openingHours: catalog.openingHours,
    mapUrl: catalog.mapUrl,
    instagramUrl: catalog.instagramUrl,
  };
  return {
    slug: catalog.slug,
    name: catalog.displayName ?? catalog.store.name,
    indexable: catalog.indexable,
    ...Object.fromEntries(
      Object.entries(optional).filter(([, value]) => value),
    ),
    ...(logo && { logo: imageVersion(logo) }),
    ...(cover && { cover: imageVersion(cover) }),
    categories,
  };
}

function encodeCursor(row: { createdAt: Date; catalogPublicId: string }) {
  return Buffer.from(
    `${row.createdAt.toISOString()}|${row.catalogPublicId}`,
  ).toString("base64url");
}

function decodeCursor(value: string) {
  if (!/^[A-Za-z0-9_-]{1,120}$/.test(value)) throw new PublicBadRequest();
  const [date, id, extra] = Buffer.from(value, "base64url")
    .toString()
    .split("|");
  const createdAt = new Date(date ?? "");
  if (
    extra !== undefined ||
    !id ||
    !uuidPattern.test(id) ||
    Number.isNaN(createdAt.getTime()) ||
    createdAt.toISOString() !== date
  )
    throw new PublicBadRequest();
  return { createdAt, id };
}

/** Category codes whose az, en or ru label contains the search text. */
function matchingCodes(q: string) {
  const folded = q.toLocaleLowerCase();
  return Object.entries(defaultCategoryLabels)
    .filter(([, labels]) =>
      Object.values(labels).some((label) =>
        label.toLocaleLowerCase().includes(folded),
      ),
    )
    .map(([code]) => code);
}

export interface PublicProductQuery {
  category?: string;
  q?: string;
  cursor?: string;
}

export async function listPublicProducts(
  db: Db,
  slug: string,
  query: PublicProductQuery,
): Promise<PublicProductPage> {
  const catalog = await resolveCatalog(db, slug);
  const where: Prisma.ProductWhereInput[] = [visibleWhere(catalog)];
  if (query.category !== undefined) {
    if (!uuidPattern.test(query.category)) throw new PublicBadRequest();
    where.push({ categoryId: query.category.toLowerCase() });
  }
  const q = query.q?.trim();
  if (query.q !== undefined && query.q.length > maxPublicSearchLength)
    throw new PublicBadRequest();
  if (q) {
    // Only public text is searched. Internal name, code and notes never are,
    // so a search cannot confirm private text.
    const codes = matchingCodes(q);
    where.push({
      OR: [
        { catalogTitle: { contains: q, mode: "insensitive" } },
        { productCategory: { name: { contains: q, mode: "insensitive" } } },
        ...(codes.length ? [{ productCategory: { code: { in: codes } } }] : []),
      ],
    });
  }
  if (query.cursor !== undefined) {
    const cursor = decodeCursor(query.cursor);
    where.push({
      OR: [
        { createdAt: { lt: cursor.createdAt } },
        { createdAt: cursor.createdAt, catalogPublicId: { lt: cursor.id } },
      ],
    });
  }
  const rows: ProductRow[] = await db.product.findMany({
    where: { AND: where },
    orderBy: [{ createdAt: "desc" }, { catalogPublicId: "desc" }],
    take: publicPageSize + 1,
    select: productFields(catalog),
  });
  const page = rows.slice(0, publicPageSize);
  return {
    items: page.map((row) => presentProduct(catalog, row)),
    ...(rows.length > publicPageSize && {
      nextCursor: encodeCursor(page.at(-1)!),
    }),
  };
}

async function findVisibleProduct(
  db: Db,
  catalog: ResolvedCatalog,
  publicId: string,
) {
  if (!uuidPattern.test(publicId)) throw new PublicNotFound();
  const row: ProductRow | null = await db.product.findFirst({
    where: {
      ...visibleWhere(catalog),
      catalogPublicId: publicId.toLowerCase(),
    },
    select: productFields(catalog),
  });
  if (!row) throw new PublicNotFound();
  return row;
}

export async function getPublicProduct(
  db: Db,
  slug: string,
  publicId: string,
): Promise<PublicProduct> {
  const catalog = await resolveCatalog(db, slug);
  return presentProduct(
    catalog,
    await findVisibleProduct(db, catalog, publicId),
  );
}

/** The private object key behind a public image, after the visibility check. */
export async function publicImageKey(
  db: Db,
  slug: string,
  target: { kind: "product"; publicId: string } | { kind: "logo" | "cover" },
) {
  const catalog = await resolveCatalog(db, slug);
  let key: string | undefined;
  if (target.kind === "product") {
    const row = await findVisibleProduct(db, catalog, target.publicId);
    key = scopedPhotoKey(catalog, row.id, row.photoObjectKey);
  } else {
    key = scopedCatalogAssetKey(
      catalog,
      target.kind,
      target.kind === "logo" ? catalog.logoObjectKey : catalog.coverObjectKey,
    );
  }
  if (!key) throw new PublicNotFound();
  return key;
}
