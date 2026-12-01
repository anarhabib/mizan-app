import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  categoryLabel,
  parseProductCatalogInput,
  type ProductDetail,
} from "@mizan/contracts";
import { QrCode } from "lucide-react";
import { Button } from "@/components/ui/button";
import { catalogUrl } from "@/shared/lib/qr";
import { QrShare } from "@/shared/ui/QrShare";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { PendingButton } from "@/shared/ui/PendingButton";
import { useUpdateProductCatalog } from "../api/mutations";
import type { ProductScope } from "../api/queries";

/**
 * The owner's catalog choice for one product. Public visibility also needs the
 * item to be in stock; the server derives that, so the badge explains both.
 */
export function ProductCatalog({
  scope,
  product,
  owner,
}: {
  scope: ProductScope;
  product: ProductDetail;
  owner: boolean;
}) {
  const { t, i18n } = useTranslation(["products", "errors"]);
  const [sharing, setSharing] = useState(false);
  const id = useId();
  const saved = product.catalog ?? { visible: false, title: null };
  const [visible, setVisible] = useState(saved.visible);
  const [title, setTitle] = useState(saved.title ?? "");
  const [invalid, setInvalid] = useState(false);
  const mutation = useUpdateProductCatalog(scope, product.id);
  const shareUrl = product.catalog?.path
    ? catalogUrl(product.catalog.path)
    : undefined;
  const changed = visible !== saved.visible || title !== (saved.title ?? "");
  const state = !saved.visible
    ? "hiddenByOwner"
    : product.status === "IN_STOCK"
      ? "shown"
      : "hiddenByStatus";

  function submit(event: FormEvent) {
    event.preventDefault();
    if (mutation.isPending) return;
    const parsed = parseProductCatalogInput({
      catalogVisible: visible,
      catalogTitle: visible ? title : saved.title,
    });
    if ("field" in parsed) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    mutation.mutate(parsed.input, {
      onSuccess: () => toast.success(t("catalog.saved")),
    });
  }

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="grid gap-3 border-t pt-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${id}-title`} className="font-heading font-semibold">
          {t("catalog.section")}
        </h3>
        <Badge variant={state === "shown" ? "success" : "secondary"}>
          {t(`catalog.${state}`)}
        </Badge>
      </div>
      {state === "shown" && shareUrl && (
        <div className="grid gap-3">
          <Button
            type="button"
            variant="outline"
            className="min-h-10 justify-self-start lg:min-h-8"
            aria-expanded={sharing}
            aria-controls={`${id}-share`}
            onClick={() => setSharing(!sharing)}
          >
            <QrCode aria-hidden="true" />
            {sharing ? t("catalog.hideShare") : t("catalog.share")}
          </Button>
          <div id={`${id}-share`} hidden={!sharing}>
            {sharing && (
              <QrShare
                url={shareUrl}
                name={
                  saved.title ??
                  categoryLabel(
                    product.productCategory ?? {
                      code: null,
                      name: product.category,
                    },
                    i18n.language,
                  )
                }
              />
            )}
          </div>
        </div>
      )}
      {owner && (
        <form onSubmit={submit} className="grid gap-3">
          <fieldset disabled={mutation.isPending} className="grid gap-3">
            <div className="flex items-start justify-between gap-4">
              <div className="grid gap-1">
                <Label htmlFor={`${id}-visible`}>{t("catalog.visible")}</Label>
                <p id={`${id}-hint`} className="text-sm text-muted-foreground">
                  {t("catalog.visibleHint")}
                </p>
              </div>
              <Switch
                id={`${id}-visible`}
                aria-describedby={`${id}-hint`}
                className="relative mt-1 shrink-0 after:absolute after:-inset-y-3 after:inset-x-0 motion-reduce:transition-none **:data-[slot=switch-thumb]:motion-reduce:transition-none"
                checked={visible}
                onCheckedChange={setVisible}
              />
            </div>
            {visible && (
              <div className="grid gap-2">
                <Label htmlFor={`${id}-name`}>
                  {t("formFields.catalogTitle")}
                </Label>
                <Input
                  id={`${id}-name`}
                  value={title}
                  maxLength={120}
                  autoComplete="off"
                  enterKeyHint="done"
                  aria-invalid={invalid || undefined}
                  aria-describedby={`${id}-title-hint`}
                  onChange={(event) => setTitle(event.target.value)}
                />
                <p
                  id={`${id}-title-hint`}
                  className="text-sm text-muted-foreground"
                >
                  {t("catalog.titleHint")}
                </p>
                {invalid && (
                  <p role="alert" className="text-sm text-destructive">
                    {t("validation.catalogTitle")}
                  </p>
                )}
              </div>
            )}
            {mutation.error && (
              <p role="alert" className="text-destructive">
                {t(mutation.error.code, {
                  ns: "errors",
                  defaultValue: t("generic", { ns: "errors" }),
                })}
              </p>
            )}
            {changed && (
              <PendingButton
                type="submit"
                pending={mutation.isPending}
                className="min-h-10 justify-self-start lg:min-h-8"
              >
                {t("catalog.save")}
              </PendingButton>
            )}
          </fieldset>
        </form>
      )}
    </section>
  );
}
