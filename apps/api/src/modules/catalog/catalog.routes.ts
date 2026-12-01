import type { FastifyInstance, FastifyRequest } from "fastify";
import { parseStoreCatalogInput } from "@mizan/contracts";
import { AccessError } from "../access/access.errors.js";
import { resolveAccessContext } from "../access/access.service.js";
import { canManageAsOwner } from "../access/display-mode.js";
import { authenticate } from "../../plugins/auth.js";
import type { AccessOptions } from "../../plugins/request-context.js";
import type { ProductOptions } from "../products/product.service.js";
import {
  confirmCatalogAsset,
  getCatalogSettings,
  removeCatalogAsset,
  saveCatalogSettings,
  startCatalogAssetUpload,
  type CatalogAsset,
} from "./catalog.service.js";

type Params = { organizationId: string; storeId: string };
type AssetParams = Params & { asset: string };

function readAsset(value: string): CatalogAsset {
  if (value !== "logo" && value !== "cover")
    throw new AccessError("INVALID_CATALOG");
  return value;
}

// Owner-only storefront settings. Every handler checks the owner role again
// inside its transaction, so a hidden UI control is never the only guard.
export function registerCatalogRoutes(
  app: FastifyInstance,
  access?: AccessOptions,
  products?: ProductOptions,
) {
  const preHandler =
    access && products
      ? [
          authenticate(access.db, access.verifyToken),
          async (request: FastifyRequest<{ Params: Params }>) => {
            if (!request.identity) throw new AccessError("UNAUTHENTICATED");
            request.access = await resolveAccessContext(
              access.db,
              request.identity,
              request.params.organizationId,
              request.params.storeId,
            );
            if (!canManageAsOwner(request.access))
              throw new AccessError("ACCESS_DENIED");
          },
        ]
      : async () => {
          throw new AccessError("AUTH_UNAVAILABLE");
        };
  function options() {
    if (!products) throw new AccessError("AUTH_UNAVAILABLE");
    return products;
  }
  const base = "/organizations/:organizationId/stores/:storeId/catalog";

  app.get<{ Params: Params }>(base, { preHandler }, (request) =>
    getCatalogSettings(options().db, request.access!),
  );
  app.patch<{ Params: Params }>(base, { preHandler }, (request) => {
    const parsed = parseStoreCatalogInput(request.body);
    if ("field" in parsed)
      throw new AccessError(
        "INVALID_CATALOG",
        parsed.field === "body" ? undefined : parsed.field,
      );
    return saveCatalogSettings(options().db, request.access!, parsed.input);
  });
  app.post<{ Params: AssetParams }>(
    `${base}/:asset/upload`,
    { preHandler },
    (request) =>
      startCatalogAssetUpload(
        options().db,
        options().storage,
        request.access!,
        readAsset(request.params.asset),
      ),
  );
  app.post<{ Params: AssetParams; Body: { uploadId?: unknown } | null }>(
    `${base}/:asset`,
    { preHandler },
    (request) =>
      confirmCatalogAsset(
        options().db,
        options().storage,
        request.access!,
        readAsset(request.params.asset),
        request.body?.uploadId,
      ),
  );
  app.delete<{ Params: AssetParams }>(
    `${base}/:asset`,
    { preHandler },
    (request) =>
      removeCatalogAsset(
        options().db,
        request.access!,
        readAsset(request.params.asset),
      ),
  );
}
