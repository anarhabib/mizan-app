import { useId, useRef, type ReactNode } from "react";
import { Controller, useForm, type FieldErrors } from "react-hook-form";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { ImagePlus, RotateCw } from "lucide-react";
import {
  catalogTextLimits,
  parseStoreCatalogInput,
  type StoreCatalogInput,
  type StoreCatalogSettings,
} from "@mizan/contracts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { photoAccept } from "@/features/products";
import { ListSkeleton } from "@/shared/ui/ListSkeleton";
import { PendingButton } from "@/shared/ui/PendingButton";
import { QrShare } from "@/shared/ui/QrShare";
import { catalogOrigin, catalogUrl } from "@/shared/lib/qr";
import {
  catalogSettingsQuery,
  useCatalogAsset,
  useSaveCatalogSettings,
  type CatalogAsset,
} from "../api/catalog";

type Scope = { organizationId: string; storeId: string };
type Values = Record<Exclude<keyof StoreCatalogInput, BooleanKey>, string> &
  Record<BooleanKey, boolean>;
type BooleanKey =
  "enabled" | "indexable" | "showPrice" | "showWeight" | "showPurity";
type TextKey = Exclude<keyof Values, BooleanKey>;

function defaults(settings: StoreCatalogSettings): Values {
  return {
    slug: settings.slug ?? "",
    enabled: settings.enabled,
    indexable: settings.indexable,
    showPrice: settings.showPrice,
    showWeight: settings.showWeight,
    showPurity: settings.showPurity,
    displayName: settings.displayName ?? "",
    description: settings.description ?? "",
    phone: settings.phone ?? "",
    whatsapp: settings.whatsapp ?? "",
    address: settings.address ?? "",
    openingHours: settings.openingHours ?? "",
    mapUrl: settings.mapUrl ?? "",
    instagramUrl: settings.instagramUrl ?? "",
  };
}

function resolve(values: Values) {
  const parsed = parseStoreCatalogInput(values);
  if ("input" in parsed) return { values: parsed.input, errors: {} };
  const field = parsed.field === "body" ? "slug" : parsed.field;
  return {
    values: {},
    errors: { [field]: { type: "validate" } } as FieldErrors<Values>,
  };
}

export function CatalogSettingsSection({ scope }: { scope: Scope }) {
  const { t } = useTranslation("settings");
  const id = useId();
  const query = useQuery(catalogSettingsQuery(scope));
  return (
    <section
      aria-labelledby={`${id}-title`}
      className="grid gap-4 rounded-lg border bg-card p-4"
    >
      <div>
        <h2 id={`${id}-title`} className="font-heading text-base font-semibold">
          {t("catalog.title")}
        </h2>
        <p className="mt-2 text-muted-foreground">{t("catalog.description")}</p>
      </div>
      {query.isPending ? (
        <ListSkeleton rows={3} />
      ) : query.isError ? (
        <div role="alert" className="grid justify-items-start gap-3">
          <p>{t("genericError")}</p>
          <Button
            variant="outline"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className="min-h-10 lg:min-h-8"
          >
            <RotateCw aria-hidden="true" />
            {t("retry")}
          </Button>
        </div>
      ) : (
        <CatalogForm
          key={JSON.stringify(query.data)}
          scope={scope}
          settings={query.data}
        />
      )}
    </section>
  );
}

function CatalogForm({
  scope,
  settings,
}: {
  scope: Scope;
  settings: StoreCatalogSettings;
}) {
  const { t } = useTranslation("settings");
  const id = useId();
  const save = useSaveCatalogSettings(scope);
  const form = useForm<Values, unknown, StoreCatalogInput>({
    defaultValues: defaults(settings),
    resolver: resolve,
  });
  const { errors } = form.formState;
  const busy = save.isPending;
  const link = settings.slug ? catalogUrl(`/${settings.slug}`) : undefined;
  const serverField =
    save.error?.code === "CATALOG_SLUG_CONFLICT"
      ? "slug"
      : save.error?.code === "INVALID_CATALOG"
        ? save.error.field
        : undefined;

  function text(
    name: TextKey,
    options: {
      multiline?: boolean;
      type?: string;
      inputMode?: "tel" | "url" | "text";
      autoComplete?: string;
      placeholder?: string;
      readOnly?: boolean;
      hint?: string;
    } = {},
  ) {
    const fieldId = `${id}-${name}`;
    const invalid = Boolean(errors[name]) || serverField === name;
    const max =
      name in catalogTextLimits
        ? catalogTextLimits[name as keyof typeof catalogTextLimits]
        : name === "slug"
          ? 40
          : 500;
    const shared = {
      id: fieldId,
      disabled: busy,
      readOnly: options.readOnly,
      maxLength: max,
      "aria-invalid": invalid || undefined,
      "aria-describedby":
        [options.hint && `${fieldId}-hint`, invalid && `${fieldId}-error`]
          .filter(Boolean)
          .join(" ") || undefined,
      ...form.register(name),
    };
    return (
      <div className="grid min-w-0 content-start gap-2">
        <Label htmlFor={fieldId}>{t(`catalog.fields.${name}`)}</Label>
        {options.multiline ? (
          <Textarea rows={3} {...shared} />
        ) : (
          <Input
            type={options.type ?? "text"}
            inputMode={options.inputMode}
            autoComplete={options.autoComplete ?? "off"}
            placeholder={options.placeholder}
            {...shared}
          />
        )}
        {options.hint && (
          <p id={`${fieldId}-hint`} className="text-sm text-muted-foreground">
            {options.hint}
          </p>
        )}
        {invalid && (
          <p
            id={`${fieldId}-error`}
            role="alert"
            className="text-sm text-destructive"
          >
            {save.error?.code === "CATALOG_SLUG_CONFLICT" && name === "slug"
              ? t("catalog.errors.slugTaken")
              : t(`catalog.errors.${name}`)}
          </p>
        )}
      </div>
    );
  }

  function toggle(name: BooleanKey, hint?: string) {
    const fieldId = `${id}-${name}`;
    return (
      <div className="flex items-start justify-between gap-4 py-1">
        <div className="grid gap-1">
          <Label htmlFor={fieldId}>{t(`catalog.fields.${name}`)}</Label>
          {hint && (
            <p id={`${fieldId}-hint`} className="text-sm text-muted-foreground">
              {hint}
            </p>
          )}
        </div>
        <Controller
          control={form.control}
          name={name}
          render={({ field }) => (
            <Switch
              id={fieldId}
              aria-describedby={hint ? `${fieldId}-hint` : undefined}
              className="relative mt-1 shrink-0 after:absolute after:-inset-y-3 after:inset-x-0 motion-reduce:transition-none **:data-[slot=switch-thumb]:motion-reduce:transition-none"
              checked={field.value}
              disabled={busy}
              onCheckedChange={field.onChange}
            />
          )}
        />
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <Group title={t("catalog.shareTitle")}>
        {!catalogOrigin() ? (
          <p className="text-sm text-muted-foreground">
            {t("catalog.noOrigin")}
          </p>
        ) : settings.slug && settings.enabled && link ? (
          <QrShare
            url={link}
            name={settings.displayName ?? settings.storeName}
          />
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("catalog.shareAfterEnable")}
          </p>
        )}
      </Group>
      <form
        noValidate
        onSubmit={form.handleSubmit((input) =>
          save.mutate(input, {
            onSuccess: () => toast.success(t("catalog.saved")),
          }),
        )}
      >
        <fieldset disabled={busy} className="grid gap-4">
          {toggle("enabled", t("catalog.hints.enabled"))}
          <Group title={t("catalog.groups.store")}>
            {text("displayName", {
              placeholder: settings.storeName,
              autoComplete: "organization",
              hint: t("catalog.hints.displayName", {
                name: settings.storeName,
              }),
            })}
            {text("address", { autoComplete: "street-address" })}
            <div className="grid gap-3 sm:grid-cols-2">
              {text("phone", {
                type: "tel",
                inputMode: "tel",
                autoComplete: "tel",
                placeholder: "+994 50 123 45 67",
              })}
              {text("whatsapp", {
                type: "tel",
                inputMode: "tel",
                placeholder: "+994 50 123 45 67",
              })}
            </div>
            {text("openingHours", { placeholder: t("catalog.hoursExample") })}
            {text("description", { multiline: true })}
            <div className="grid gap-3 sm:grid-cols-2">
              {text("instagramUrl", {
                type: "url",
                inputMode: "url",
                placeholder: "https://instagram.com/…",
              })}
              {text("mapUrl", {
                type: "url",
                inputMode: "url",
                placeholder: "https://maps.app.goo.gl/…",
              })}
            </div>
          </Group>
          <Group title={t("catalog.groups.display")}>
            {toggle("showPrice", t("catalog.hints.showPrice"))}
            {toggle("showWeight")}
            {toggle("showPurity")}
            {toggle("indexable", t("catalog.hints.indexable"))}
          </Group>
          <Group title={t("catalog.groups.address")}>
            {text("slug", {
              readOnly: Boolean(settings.slug),
              autoComplete: "off",
              placeholder: "qizil-ev",
              hint: settings.slug
                ? t("catalog.hints.slugLocked")
                : t("catalog.hints.slug"),
            })}
          </Group>
          {save.error &&
            !serverField &&
            !(save.error.code === "INVALID_CATALOG") && (
              <p role="alert" className="text-destructive">
                {t("genericError")}
              </p>
            )}
          <PendingButton
            type="submit"
            pending={busy}
            className="min-h-11 justify-self-start lg:min-h-9"
          >
            {t("catalog.save")}
          </PendingButton>
        </fieldset>
      </form>
      {settings.slug ? (
        <Group title={t("catalog.groups.branding")}>
          <AssetControl scope={scope} asset="logo" present={settings.hasLogo} />
          <AssetControl
            scope={scope}
            asset="cover"
            present={settings.hasCover}
          />
        </Group>
      ) : (
        <p className="text-sm text-muted-foreground">
          {t("catalog.hints.brandingAfterSave")}
        </p>
      )}
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-3 border-t pt-4">
      <legend className="float-left mb-1 w-full font-medium">{title}</legend>
      {children}
    </fieldset>
  );
}

function AssetControl({
  scope,
  asset,
  present,
}: {
  scope: Scope;
  asset: CatalogAsset;
  present: boolean;
}) {
  const { t } = useTranslation(["settings", "errors"]);
  const input = useRef<HTMLInputElement>(null);
  const { upload, remove } = useCatalogAsset(scope, asset);
  const busy = upload.isPending || remove.isPending;
  const error = upload.error ?? remove.error;
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-medium">{t(`catalog.assets.${asset}`)}</p>
          <p className="text-sm text-muted-foreground">
            {present ? t("catalog.assets.present") : t("catalog.assets.none")}
          </p>
        </div>
        <div className="flex gap-2">
          <input
            ref={input}
            type="file"
            accept={photoAccept}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              if (file && !busy)
                upload.mutate(file, {
                  onSuccess: () => toast.success(t("catalog.saved")),
                });
            }}
          />
          <PendingButton
            type="button"
            variant="outline"
            pending={upload.isPending}
            disabled={busy}
            className="min-h-10 lg:min-h-8"
            onClick={() => input.current?.click()}
          >
            {!upload.isPending && <ImagePlus aria-hidden="true" />}
            {present ? t("catalog.assets.replace") : t("catalog.assets.add")}
            <span className="sr-only">{t(`catalog.assets.${asset}`)}</span>
          </PendingButton>
          {present && (
            <PendingButton
              type="button"
              variant="ghost"
              pending={remove.isPending}
              disabled={busy}
              className="min-h-10 lg:min-h-8"
              onClick={() => remove.mutate()}
            >
              {t("catalog.assets.remove")}
              <span className="sr-only">{t(`catalog.assets.${asset}`)}</span>
            </PendingButton>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {t(error.code, {
            ns: "errors",
            defaultValue: t("generic", { ns: "errors" }),
          })}
        </p>
      )}
    </div>
  );
}
