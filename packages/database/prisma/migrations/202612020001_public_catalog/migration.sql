-- Public catalog. Additive only: no existing row is rewritten except new defaulted columns.
-- Existing products stay hidden (catalogVisible false). The API defaults new products to visible.
ALTER TABLE "mizan"."Product"
    ADD COLUMN "catalogVisible" BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN "catalogTitle" TEXT,
    ADD COLUMN "catalogPublicId" UUID NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX "Product_catalogPublicId_key" ON "mizan"."Product"("catalogPublicId");
CREATE INDEX "Product_organizationId_storeId_catalogVisible_status_idx"
    ON "mizan"."Product"("organizationId", "storeId", "catalogVisible", "status");

CREATE TABLE "mizan"."StoreCatalog" (
    "organizationId" UUID NOT NULL,
    "storeId" UUID NOT NULL,
    "slug" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "indexable" BOOLEAN NOT NULL DEFAULT false,
    "showPrice" BOOLEAN NOT NULL DEFAULT false,
    "showWeight" BOOLEAN NOT NULL DEFAULT true,
    "showPurity" BOOLEAN NOT NULL DEFAULT true,
    "displayName" TEXT,
    "description" TEXT,
    "phone" TEXT,
    "whatsapp" TEXT,
    "address" TEXT,
    "openingHours" TEXT,
    "mapUrl" TEXT,
    "instagramUrl" TEXT,
    "logoObjectKey" TEXT,
    "coverObjectKey" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StoreCatalog_pkey" PRIMARY KEY ("organizationId", "storeId"),
    CONSTRAINT "StoreCatalog_slug_check" CHECK ("slug" ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$')
);

CREATE UNIQUE INDEX "StoreCatalog_slug_key" ON "mizan"."StoreCatalog"("slug");

ALTER TABLE "mizan"."StoreCatalog"
    ADD CONSTRAINT "StoreCatalog_organizationId_storeId_fkey"
    FOREIGN KEY ("organizationId", "storeId") REFERENCES "mizan"."Store"("organizationId", "id")
    ON DELETE RESTRICT ON UPDATE CASCADE;
