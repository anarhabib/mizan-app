import {
  queryOptions,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import type {
  ProductPhotoUpload,
  StoreCatalogInput,
  StoreCatalogSettings,
  StoreContext,
} from "@mizan/contracts";
import { apiRequest, type ApiError } from "@/shared/lib/api";
import { prepareProductPhoto, putSignedPhoto } from "@/features/products";

type CatalogScope = Pick<StoreContext, "organizationId" | "storeId">;
export type CatalogAsset = "logo" | "cover";

export const catalogSettingsKey = ({ organizationId, storeId }: CatalogScope) =>
  ["settings", organizationId, storeId, "catalog"] as const;

const catalogPath = ({ organizationId, storeId }: CatalogScope) =>
  `/organizations/${encodeURIComponent(organizationId)}/stores/${encodeURIComponent(storeId)}/catalog`;

export function catalogSettingsQuery(scope: CatalogScope) {
  return queryOptions<StoreCatalogSettings, ApiError>({
    queryKey: catalogSettingsKey(scope),
    queryFn: ({ signal }) =>
      apiRequest<StoreCatalogSettings>(catalogPath(scope), { signal }),
    staleTime: 60_000,
    retry: false,
  });
}

export function useSaveCatalogSettings(scope: CatalogScope) {
  const client = useQueryClient();
  return useMutation<StoreCatalogSettings, ApiError, StoreCatalogInput>({
    retry: false,
    mutationFn: (body) =>
      apiRequest<StoreCatalogSettings>(catalogPath(scope), {
        method: "PATCH",
        body,
      }),
    onSuccess: (settings) =>
      client.setQueryData(catalogSettingsKey(scope), settings),
    onError: (error) => {
      if (error.isNetwork)
        return client.invalidateQueries({
          queryKey: catalogSettingsKey(scope),
          exact: true,
        });
    },
  });
}

/** Uploads a logo or cover: downscaled on the device, then sent to the signed URL. */
export function useCatalogAsset(scope: CatalogScope, asset: CatalogAsset) {
  const client = useQueryClient();
  const refresh = () =>
    client.invalidateQueries({
      queryKey: catalogSettingsKey(scope),
      exact: true,
    });
  const upload = useMutation<StoreCatalogSettings, ApiError, File>({
    retry: false,
    mutationFn: async (file) => {
      const jpeg = await prepareProductPhoto(file);
      const { uploadId, uploadUrl } = await apiRequest<ProductPhotoUpload>(
        `${catalogPath(scope)}/${asset}/upload`,
        { method: "POST" },
      );
      await putSignedPhoto(uploadUrl, jpeg);
      return apiRequest<StoreCatalogSettings>(
        `${catalogPath(scope)}/${asset}`,
        {
          method: "POST",
          body: { uploadId },
        },
      );
    },
    onSuccess: (settings) =>
      client.setQueryData(catalogSettingsKey(scope), settings),
    onError: refresh,
  });
  const remove = useMutation<StoreCatalogSettings, ApiError>({
    retry: false,
    mutationFn: () =>
      apiRequest<StoreCatalogSettings>(`${catalogPath(scope)}/${asset}`, {
        method: "DELETE",
      }),
    onSuccess: (settings) =>
      client.setQueryData(catalogSettingsKey(scope), settings),
    onError: refresh,
  });
  return { upload, remove };
}
