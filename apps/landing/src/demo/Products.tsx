import { tr } from "../i18n";
import { useState, type ReactNode } from "react";
import { Plus, ShoppingCart } from "lucide-react";
import { byId, inCatalog, useDemo } from "./store";
import { newProductPhoto, type Product, type Status } from "./data";
import { grams, money, parseDecimal, plain, priceOf, today } from "./format";
import {
  Badge,
  Button,
  Card,
  Input,
  List,
  PhotoPicker,
  Qr,
  Row,
  Select,
  Stats,
  Switch,
  Tabs,
} from "./ui";
import { ProductArt, StatusBadge, Thumb } from "./shared";

export function Products() {
  const { state, open } = useDemo();
  const [view, setView] = useState<"items" | "sets">("items");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("stock");
  const [category, setCategory] = useState("");
  const [purity, setPurity] = useState("");

  const stock = state.products.filter((p) => p.status === "stock");
  const needle = query.trim().toLocaleLowerCase("az");
  const rows = state.products.filter(
    (p) =>
      (!status || p.status === status) &&
      (!category || p.category === category) &&
      (!purity || String(p.purity) === purity) &&
      `${p.code} ${p.name} ${tr(p.name)}`
        .toLocaleLowerCase("az")
        .includes(needle),
  );

  const summary: [string, ReactNode][] = [
    ["Mövcud məhsullar", stock.length],
    [
      "Satılmış məhsullar",
      state.products.filter((p) => p.status === "sold").length,
    ],
    ["Ümumi çəki", grams(stock.reduce((sum, p) => sum + p.mg, 0))],
  ];
  if (state.owner)
    summary.push([
      "Ehtiyatın alış dəyəri",
      money(stock.reduce((sum, p) => sum + p.costQ, 0)),
    ]);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="ui-title">
          {view === "items" ? tr("Məhsullar") : tr("Zinət əşyası dəstləri")}
        </h3>
        {state.owner && (
          <Button
            variant="solid"
            onClick={() =>
              open({ type: view === "items" ? "addProduct" : "addSet" })
            }
          >
            <Plus size={14} />
            {view === "items" ? tr("Məhsul əlavə et") : tr("Dəst yarat")}
          </Button>
        )}
      </div>
      <Tabs
        label="Görünüş"
        value={view}
        onChange={setView}
        options={[
          ["items", "Məhsullar"],
          ["sets", "Dəstlər"],
        ]}
      />

      {view === "items" ? (
        <>
          <Card title="Məhsul ehtiyatının icmalı">
            <Stats items={summary} />
          </Card>
          <div className="grid grid-cols-2 gap-2 @2xl:grid-cols-4">
            <Input
              label="Stokda axtarış"
              placeholder="Kod və ya ad"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <Select
              label="Status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              options={[
                ["", "Hamısı"],
                ["stock", "Stokda"],
                ["sold", "Satılıb"],
                ["repair", "Təmirdə"],
              ]}
            />
            <Select
              label="Kateqoriya"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                ["", "Hamısı"],
                ...state.settings.categories.map((c): [string, string] => [
                  c.name,
                  c.name,
                ]),
              ]}
            />
            <Select
              label="Əyar"
              value={purity}
              onChange={(e) => setPurity(e.target.value)}
              options={[
                ["", "Hamısı"],
                ...state.settings.purities.map((p): [string, string] => [
                  String(p.value),
                  String(p.value),
                ]),
              ]}
            />
          </div>
          <List empty="Uyğun məhsul tapılmadı.">
            {rows.map((p) => (
              <Row
                key={p.id}
                onClick={() => open({ type: "product", id: p.id })}
                leading={<Thumb product={p} />}
                title={p.name}
                subtitle={`${p.code} · ${tr(p.category)} · ${grams(p.mg)} · ${p.purity}`}
                trailing={<StatusBadge status={p.status} />}
              />
            ))}
          </List>
        </>
      ) : (
        <List empty="Hələ dəst yoxdur.">
          {state.sets.map((set) => {
            const items = set.productIds.map((id) => byId(state.products, id)!);
            return (
              <Row
                key={set.id}
                onClick={() => open({ type: "set", id: set.id })}
                title={set.name}
                subtitle={`${items.length} ${tr("məhsul")} · ${grams(items.reduce((sum, p) => sum + p.mg, 0))}`}
                trailing={
                  items.every((p) => p.status === "stock") ? (
                    <Badge tone="good">{tr("Tam dəst")}</Badge>
                  ) : (
                    <Badge tone="warn">{tr("Bəziləri stokda deyil")}</Badge>
                  )
                }
              />
            );
          })}
        </List>
      )}
    </div>
  );
}

export function ProductDetail({ id }: { id: string }) {
  const { state, update, open } = useDemo();
  const product = byId(state.products, id)!;
  const [who, setWho] = useState("");
  const change = (apply: (p: Product) => void, notice?: string) =>
    update((draft) => apply(byId(draft.products, id)!), notice);
  const demoUrl = `${location.origin}${location.pathname}#demo`;

  const facts: [string, ReactNode][] = [
    ["Kod", product.code],
    ["Kateqoriya", product.category],
    ["Ümumi çəki", grams(product.mg)],
    ["Əyar", product.purity],
    ["Sabit satış qiyməti", product.fixedQ ? money(product.fixedQ) : "—"],
  ];
  if (product.stone) facts.push(["Daş qrupu", product.stone]);
  if (state.owner || state.settings.staffSeesCost)
    facts.push(["Alış dəyəri", money(product.costQ)]);

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <StatusBadge status={product.status} />
        {product.status === "stock" && (
          <Button
            variant="solid"
            onClick={() => open({ type: "sell", ids: [id] })}
          >
            <ShoppingCart size={14} /> {tr("Sat")}
          </Button>
        )}
      </div>
      <div className="mx-auto size-44 rounded-lg border border-(--ui-border) bg-white">
        <ProductArt product={product} />
      </div>
      {state.owner && (
        <>
          <PhotoPicker
            label="Şəkil seç (yalnız bu brauzerdə qalır)"
            onPick={(url) => change((p) => void (p.photo = url))}
          />
          {product.status !== "sold" && (
            <Button onClick={() => open({ type: "editProduct", id })}>
              {tr("Məhsulu redaktə et")}
            </Button>
          )}
        </>
      )}
      <Stats items={facts} />

      <Card
        title="Onlayn kataloq"
        action={
          inCatalog(state, product) ? (
            <Badge tone="good">{tr("Kataloqda görünür")}</Badge>
          ) : (
            <Badge>{tr("Gizlidir")}</Badge>
          )
        }
      >
        {state.owner ? (
          <>
            <Switch
              label="Kataloqda göstər"
              hint="Məhsul satıldıqda avtomatik olaraq kataloqdan çıxır."
              checked={product.visible}
              onChange={(visible) => change((p) => void (p.visible = visible))}
            />
            <Input
              label="Kataloq adı (istəyə görə)"
              hint="Boş qalsa, kateqoriya adı göstərilir. Daxili ad heç vaxt göstərilmir."
              value={product.title}
              maxLength={60}
              onChange={(e) => change((p) => void (p.title = e.target.value))}
            />
          </>
        ) : (
          <p className="text-xs text-(--ui-muted)">
            {tr("Kataloq görünüşünü yalnız sahib dəyişir.")}
          </p>
        )}
        {inCatalog(state, product) && (
          <div className="flex items-center gap-3">
            <Qr value={demoUrl} label="Bu demonun QR kodu" />
            <p className="text-xs text-(--ui-muted)">
              {tr(
                "Proqramda hər məhsulun öz paylaşım linki və QR kodu olur. Bu QR isə demonu telefonda açır.",
              )}
            </p>
          </div>
        )}
      </Card>

      {product.status !== "sold" && state.owner && (
        <Card title="Təmirlər">
          {product.status === "stock" ? (
            <>
              <Input
                label="Usta və ya təchizatçı"
                value={who}
                onChange={(e) => setWho(e.target.value)}
              />
              <Button
                onClick={() =>
                  change((p) => {
                    p.status = "repair";
                    p.repairs.unshift({
                      who: who.trim() || "Usta",
                      note: "",
                      opened: today,
                    });
                  }, "Məhsul təmirə göndərildi və kataloqdan çıxdı.")
                }
              >
                {tr("Təmirə göndər")}
              </Button>
            </>
          ) : (
            <Button
              onClick={() =>
                change((p) => {
                  p.status = "stock";
                  p.repairs[0].closed = today;
                }, "Təmir tamamlandı, məhsul yenidən stokdadır.")
              }
            >
              {tr("Təmiri tamamla")}
            </Button>
          )}
          {product.repairs.map((repair, i) => (
            <p key={i} className="text-xs">
              {tr(repair.who)} · {repair.opened}
              {repair.closed
                ? ` – ${repair.closed} (${tr("tamamlanıb")})`
                : tr(" (davam edir)")}
            </p>
          ))}
        </Card>
      )}
    </>
  );
}

export function AddProduct({ id }: { id?: string }) {
  const { state, update } = useDemo();
  const current = id ? byId(state.products, id) : undefined;
  const categories = state.settings.categories
    .filter((c) => c.active)
    .map((c) => c.name);
  const purities = state.settings.purities
    .filter((p) => p.active)
    .map((p) => String(p.value));
  const [form, setForm] = useState({
    code: current?.code ?? `MS-${4000 + state.products.length}`,
    name: current?.name ?? "Yeni üzük",
    category: current?.category ?? categories[0] ?? "Üzük",
    purity: String(current?.purity ?? purities[0] ?? 585),
    weight: current ? plain(current.mg, 3) : "2.350",
    perGram: current
      ? plain(Math.round((current.costQ * 100_000) / current.mg), 4)
      : "136",
    fixed: current?.fixedQ ? plain(current.fixedQ, 2) : "",
    stone: current?.stone ?? "",
    visible: current?.visible ?? true,
  });
  const [tried, setTried] = useState(false);
  const [photo, setPhoto] = useState(current ? current.photo : newProductPhoto);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm({ ...form, [key]: e.target.value });

  const mg = parseDecimal(form.weight, 3);
  const perGram = parseDecimal(form.perGram, 4);
  const fixed = form.fixed ? parseDecimal(form.fixed, 2) : undefined;
  const code = form.code.trim();
  const taken = state.products.some(
    (p) => p.id !== id && p.code.toLowerCase() === code.toLowerCase(),
  );
  const errors = {
    code: !code ? "Kodu yazın." : taken ? "Bu kod artıq istifadə olunub." : "",
    name: form.name.trim() ? "" : "Adı yazın.",
    weight: mg ? "" : "Çəkini qramla yazın (3 onluğa qədər).",
    perGram: perGram === null ? "Məbləği düzgün yazın." : "",
    fixed: fixed === null ? "Məbləği düzgün yazın." : "",
  };
  const show = (key: keyof typeof errors) => (tried ? errors[key] : "");

  return (
    <form
      className="grid gap-3"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setTried(true);
        if (Object.values(errors).some(Boolean)) return;
        const unchangedCost =
          current &&
          mg === current.mg &&
          form.perGram ===
            plain(Math.round((current.costQ * 100_000) / current.mg), 4);
        update(
          (draft) => {
            const fields = {
              code,
              name: form.name.trim(),
              category: form.category,
              purity: Number(form.purity),
              mg: mg!,
              costQ: unchangedCost ? current.costQ : priceOf(mg!, perGram!),
              fixedQ: fixed || undefined,
              stone: form.stone.trim() || undefined,
              photo,
              visible: form.visible,
            };
            if (id) {
              Object.assign(byId(draft.products, id)!, fields);
              draft.panel = { type: "product", id };
            } else {
              draft.products.unshift({
                ...fields,
                id: code,
                status: "stock",
                title: "",
                repairs: [],
              });
              draft.panel = null;
            }
          },
          id ? "Dəyişikliklər saxlanıldı." : "Məhsul əlavə edildi.",
        );
      }}
    >
      <div className="flex items-center gap-3">
        {photo && (
          <img
            src={photo}
            alt={tr("Seçilmiş şəkil")}
            className="size-16 rounded-md border border-(--ui-border) object-cover"
          />
        )}
        <PhotoPicker label="Şəkil seç" onPick={setPhoto} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Input
          label="Məhsulun kodu"
          value={form.code}
          onChange={set("code")}
          error={show("code")}
        />
        <Input
          label="Məhsulun adı"
          value={form.name}
          onChange={set("name")}
          error={show("name")}
        />
      </div>
      <Select
        label="Kateqoriya"
        value={form.category}
        onChange={set("category")}
        options={categories}
      />
      <div className="grid grid-cols-2 gap-2">
        <Select
          label="Əyar"
          value={form.purity}
          onChange={set("purity")}
          options={purities}
        />
        <Input
          label="Ümumi çəki (q)"
          inputMode="decimal"
          value={form.weight}
          onChange={set("weight")}
          error={show("weight")}
        />
      </div>
      <Input
        label="Bir qramın alış dəyəri (AZN)"
        inputMode="decimal"
        value={form.perGram}
        onChange={set("perGram")}
        error={show("perGram")}
      />
      <p className="rounded-md bg-(--ui-muted-bg) p-2">
        {tr("Ümumi alış dəyəri:")}{" "}
        <b>{mg && perGram !== null ? money(priceOf(mg, perGram)) : "—"}</b>
      </p>
      <Input
        label="Daş qrupu (istəyə bağlı)"
        placeholder="Almaz · 5 ədəd · 0,25 karat"
        value={form.stone}
        onChange={set("stone")}
      />
      <Input
        label="Sabit satış qiyməti (istəyə bağlı)"
        inputMode="decimal"
        value={form.fixed}
        onChange={set("fixed")}
        error={show("fixed")}
      />
      <Switch
        label="Kataloqda göstər"
        checked={form.visible}
        onChange={(visible) => setForm({ ...form, visible })}
      />
      <Button variant="solid" type="submit">
        {tr("Məhsulu saxla")}
      </Button>
    </form>
  );
}

export function SetDetail({ id }: { id: string }) {
  const { state, update, open } = useDemo();
  const set = byId(state.sets, id)!;
  const items = set.productIds.map((pid) => byId(state.products, pid)!);
  const [skipped, setSkipped] = useState<string[]>([]);
  const picked = items
    .filter((p) => p.status === "stock" && !skipped.includes(p.id))
    .map((p) => p.id);

  const facts: [string, ReactNode][] = [
    ["Məhsul sayı", items.length],
    ["Ümumi çəki", grams(items.reduce((sum, p) => sum + p.mg, 0))],
  ];
  if (state.owner)
    facts.push([
      "Alış dəyəri",
      money(items.reduce((sum, p) => sum + p.costQ, 0)),
    ]);

  return (
    <>
      <p className="text-xs text-(--ui-muted)">
        {tr("Dəstdəki hər məhsul stokda ayrıca izlənilir.")}
      </p>
      <Stats items={facts} />
      {items.map((p) => (
        <label
          key={p.id}
          className="flex items-center gap-3 rounded-md border border-(--ui-border) p-2"
        >
          <input
            type="checkbox"
            disabled={p.status !== "stock"}
            checked={picked.includes(p.id)}
            onChange={(e) =>
              setSkipped(
                e.target.checked
                  ? skipped.filter((x) => x !== p.id)
                  : [...skipped, p.id],
              )
            }
          />
          <Thumb product={p} />
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">
              {p.code} · {tr(p.name)}
            </span>
            <span className="text-xs text-(--ui-muted)">
              {grams(p.mg)} · {p.purity}
            </span>
          </span>
          <StatusBadge status={p.status as Status} />
        </label>
      ))}
      <Button
        variant="solid"
        disabled={!picked.length}
        onClick={() => open({ type: "sell", id, ids: picked })}
      >
        {tr("Seçilmiş məhsulları sat")}
      </Button>
      {state.owner && (
        <Button
          variant="danger"
          onClick={() =>
            update((draft) => {
              draft.sets = draft.sets.filter((s) => s.id !== id);
              draft.panel = null;
            }, "Dəst ləğv edildi. Məhsullar stokda qalır.")
          }
        >
          {tr("Dəsti ləğv et")}
        </Button>
      )}
    </>
  );
}

export function AddSet() {
  const { state, update } = useDemo();
  const [name, setName] = useState("Yeni dəst");
  const [picked, setPicked] = useState<string[]>([]);
  const taken = new Set(state.sets.flatMap((s) => s.productIds));
  const free = state.products.filter(
    (p) => p.status === "stock" && !taken.has(p.id),
  );
  return (
    <>
      <Input
        label="Dəstin adı"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <p className="text-xs text-(--ui-muted)">
        {tr("Ən azı iki məhsul seçin.")}
      </p>
      {free.map((p) => (
        <label key={p.id} className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={picked.includes(p.id)}
            onChange={(e) =>
              setPicked(
                e.target.checked
                  ? [...picked, p.id]
                  : picked.filter((x) => x !== p.id),
              )
            }
          />
          <Thumb product={p} />
          <span className="truncate">
            {p.code} · {tr(p.name)}
          </span>
        </label>
      ))}
      <Button
        variant="solid"
        disabled={picked.length < 2 || !name.trim()}
        onClick={() =>
          update((draft) => {
            draft.sets.push({
              id: `k${Date.now()}`,
              name: name.trim(),
              productIds: picked,
            });
            draft.panel = null;
          }, "Dəst yaradıldı.")
        }
      >
        {tr("Dəst yarat")}
      </Button>
    </>
  );
}
