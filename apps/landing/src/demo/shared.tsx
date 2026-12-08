import { tr } from "../i18n";
import { ImageIcon } from "lucide-react";
import type { Product, Status } from "./data";
import { money } from "./format";
import { Badge } from "./ui";

export function StatusBadge({ status }: { status: Status }) {
  if (status === "stock") return <Badge tone="good">{tr("Stokda")}</Badge>;
  if (status === "repair") return <Badge tone="warn">{tr("Təmirdə")}</Badge>;
  return <Badge>{tr("Satılıb")}</Badge>;
}

export function ProductArt({ product }: { product: Product }) {
  return product.photo ? (
    <img
      src={product.photo}
      alt=""
      loading="lazy"
      className="size-full rounded-[inherit] object-cover"
    />
  ) : (
    <span className="grid size-full place-items-center text-warm">
      <ImageIcon size={16} aria-hidden="true" />
    </span>
  );
}

export function SaleTotals({
  total,
  trade,
  paid,
  debt,
}: {
  total: number;
  trade: number;
  paid: number;
  debt: number;
}) {
  return (
    <dl className="ui-card grid grid-cols-2 gap-3" aria-live="polite">
      {[
        ["Satış üzrə cəmi", total],
        ["Qəbul üzrə cəmi", trade],
        ["Ödənilən məbləğ", paid],
        ["Qalıq borc", debt],
      ].map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-(--ui-muted)">{tr(label)}</dt>
          <dd className="mt-1 font-medium tabular-nums">
            {money(value as number)}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Thumb({ product }: { product: Product }) {
  return (
    <span className="size-9 shrink-0 overflow-hidden rounded-md border border-(--ui-border) bg-white">
      <ProductArt product={product} />
    </span>
  );
}
