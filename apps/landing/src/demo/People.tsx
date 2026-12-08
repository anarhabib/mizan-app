import { tr } from "../i18n";
import { useState } from "react";
import { Plus } from "lucide-react";
import {
  byId,
  debtText,
  isReturned,
  saleDebt,
  saleTotal,
  useDemo,
  type State,
} from "./store";
import type { Purchase } from "./data";
import { grams, money, parseDecimal, plain, today } from "./format";
import {
  Badge,
  Button,
  Card,
  Input,
  List,
  Row,
  Select,
  Stats,
  Switch,
  Tabs,
} from "./ui";
import { DebtPayment } from "./Sales";

const customerSales = (state: State, id: string) =>
  state.sales.filter((s) => s.customerId === id && !isReturned(s));

export function Customers() {
  const { state, open } = useDemo();
  const [query, setQuery] = useState("");
  const needle = query.trim().toLocaleLowerCase("az");
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="ui-title">{tr("Müştərilər")}</h3>
        <Button variant="solid" onClick={() => open({ type: "addCustomer" })}>
          <Plus size={14} /> {tr("Müştəri əlavə et")}
        </Button>
      </div>
      <Input
        label="Ada və ya telefona görə axtar"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <List empty="Müştəri tapılmadı.">
        {state.customers
          .filter((c) =>
            `${c.name} ${c.phone}`.toLocaleLowerCase("az").includes(needle),
          )
          .map((c) => {
            const sales = customerSales(state, c.id);
            const total = sales.reduce((sum, s) => sum + saleTotal(s), 0);
            const debt = sales.reduce((sum, s) => sum + saleDebt(s), 0);
            return (
              <Row
                key={c.id}
                onClick={() => open({ type: "customer", id: c.id })}
                title={c.name}
                subtitle={`${c.phone} · ${tr("alışlar")} ${money(total)}`}
                trailing={
                  debt ? (
                    <Badge tone="warn">
                      {tr("Borc")} {money(debt)}
                    </Badge>
                  ) : (
                    <Badge tone="good">{tr("Borc yoxdur")}</Badge>
                  )
                }
              />
            );
          })}
      </List>
    </div>
  );
}

export function CustomerDetail({ id }: { id: string }) {
  const { state, open } = useDemo();
  const customer = byId(state.customers, id)!;
  const sales = customerSales(state, id);
  return (
    <>
      <Stats
        items={[
          ["Telefon", customer.phone],
          [
            "Alışların cəmi",
            money(sales.reduce((sum, s) => sum + saleTotal(s), 0)),
          ],
          ["Qalıq borc", money(sales.reduce((sum, s) => sum + saleDebt(s), 0))],
          ["Son alış", sales[0]?.date ?? "—"],
        ]}
      />
      <Button onClick={() => open({ type: "editCustomer", id })}>
        {tr("Müştərini redaktə et")}
      </Button>
      {customer.note && <p className="text-xs">{customer.note}</p>}
      <h5 className="font-semibold">{tr("Alış tarixçəsi")}</h5>
      {!sales.length && (
        <p className="text-(--ui-muted)">{tr("Hələ alış yoxdur.")}</p>
      )}
      {sales.map((sale) => (
        <Card
          key={sale.id}
          title={sale.lines
            .map((line) => byId(state.products, line.productId)!.name)
            .join(", ")}
          action={
            <Button
              variant="ghost"
              onClick={() => open({ type: "sale", id: sale.id })}
            >
              {tr("Satışa bax")}
            </Button>
          }
        >
          <p className="text-xs text-(--ui-muted)">
            {sale.date} · {money(saleTotal(sale))} {tr("· borc")}{" "}
            {debtText(saleDebt(sale))}
          </p>
          {saleDebt(sale) > 0 && <DebtPayment sale={sale} />}
        </Card>
      ))}
    </>
  );
}

export function AddCustomer({ id }: { id?: string }) {
  const { state, update } = useDemo();
  const current = id ? byId(state.customers, id) : undefined;
  const [form, setForm] = useState({
    name: current?.name ?? "",
    phone: current?.phone ?? "",
    note: current?.note ?? "",
  });
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.name.trim() || !form.phone.trim()) return;
        update((draft) => {
          const fields = {
            name: form.name.trim(),
            phone: form.phone.trim(),
            note: form.note,
          };
          if (id) Object.assign(byId(draft.customers, id)!, fields);
          else draft.customers.push({ id: `c${Date.now()}`, ...fields });
          draft.panel = id ? { type: "customer", id } : null;
          draft.page = "customers";
        }, "Müştəri yadda saxlanıldı.");
      }}
    >
      <Input
        label="Ad"
        required
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
      />
      <Input
        label="Telefon nömrəsi"
        type="tel"
        required
        value={form.phone}
        onChange={(e) => setForm({ ...form, phone: e.target.value })}
      />
      <Input
        label="Qeyd (istəyə bağlı)"
        value={form.note}
        onChange={(e) => setForm({ ...form, note: e.target.value })}
      />
      <Button variant="solid" type="submit">
        {tr("Yadda saxla")}
      </Button>
    </form>
  );
}

const paidOf = (p: Purchase) =>
  p.payments.reduce((sum, x) => sum + x.amountQ, 0);

function PurchaseBadge({ purchase }: { purchase: Purchase }) {
  const paid = paidOf(purchase);
  if (paid >= purchase.totalQ)
    return <Badge tone="good">{tr("Ödənilib")}</Badge>;
  return paid ? (
    <Badge tone="warn">{tr("Qismən ödənilib")}</Badge>
  ) : (
    <Badge tone="bad">{tr("Ödənilməyib")}</Badge>
  );
}

export function Suppliers() {
  const { state, open } = useDemo();
  const [view, setView] = useState<"list" | "purchases">("list");
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="ui-title">{tr("Təchizatçılar")}</h3>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => open({ type: "addPurchase" })}>
            {tr("Alışı qeydə al")}
          </Button>
          <Button variant="solid" onClick={() => open({ type: "addSupplier" })}>
            <Plus size={14} /> {tr("Təchizatçı")}
          </Button>
        </div>
      </div>
      <Tabs
        label="Görünüş"
        value={view}
        onChange={setView}
        options={[
          ["list", "Təchizatçılar"],
          ["purchases", "Alışlar"],
        ]}
      />
      {view === "list" ? (
        <List empty="Təchizatçı yoxdur.">
          {state.suppliers.map((s) => (
            <Row
              key={s.id}
              onClick={() => open({ type: "supplier", id: s.id })}
              title={s.name}
              subtitle={`${tr(s.person)} · ${s.phone}`}
              trailing={
                s.active ? (
                  <Badge tone="good">{tr("Aktiv")}</Badge>
                ) : (
                  <Badge>{tr("Deaktiv")}</Badge>
                )
              }
            />
          ))}
        </List>
      ) : (
        <List empty="Alış yoxdur.">
          {state.purchases.map((p) => (
            <Row
              key={p.id}
              onClick={() => open({ type: "purchase", id: p.id })}
              title={`${tr("Alış")} ${p.date}`}
              subtitle={`${tr(byId(state.suppliers, p.supplierId)!.name)} · ${p.productIds.length} ${tr("məhsul")}`}
              trailing={
                <>
                  <span className="tabular-nums">{money(p.totalQ)}</span>
                  <PurchaseBadge purchase={p} />
                </>
              }
            />
          ))}
        </List>
      )}
    </div>
  );
}

export function SupplierDetail({ id }: { id: string }) {
  const { state, update, open } = useDemo();
  const supplier = byId(state.suppliers, id)!;
  const purchases = state.purchases.filter((p) => p.supplierId === id);
  return (
    <>
      <Stats
        items={[
          ["Əlaqələndirici şəxs", supplier.person || "—"],
          ["Telefon", supplier.phone || "—"],
          ["Alış sənədləri", purchases.length],
          [
            "Qalan borc",
            money(purchases.reduce((sum, p) => sum + p.totalQ - paidOf(p), 0)),
          ],
        ]}
      />
      <Button onClick={() => open({ type: "editSupplier", id })}>
        {tr("Təchizatçını redaktə et")}
      </Button>
      <Switch
        label="Aktiv təchizatçı"
        checked={supplier.active}
        onChange={(active) =>
          update((d) => void (byId(d.suppliers, id)!.active = active))
        }
      />
      <List empty="Alış tapılmadı.">
        {purchases.map((p) => (
          <Row
            key={p.id}
            onClick={() => open({ type: "purchase", id: p.id })}
            title={`${tr("Alış")} ${p.date}`}
            subtitle={money(p.totalQ)}
            trailing={<PurchaseBadge purchase={p} />}
          />
        ))}
      </List>
    </>
  );
}

export function PurchaseDetail({ id }: { id: string }) {
  const { state, update } = useDemo();
  const purchase = byId(state.purchases, id)!;
  const remaining = purchase.totalQ - paidOf(purchase);
  const [text, setText] = useState(plain(remaining, 2));
  const [method, setMethod] = useState("Nağd");
  const amount = parseDecimal(text, 2);
  const valid = !!amount && amount <= remaining;
  const products = purchase.productIds.map((pid) => byId(state.products, pid)!);
  return (
    <>
      <p className="flex flex-wrap items-center gap-2">
        <b>{tr(byId(state.suppliers, purchase.supplierId)!.name)}</b>
        {purchase.date}
        <PurchaseBadge purchase={purchase} />
      </p>
      <Stats
        items={[
          ["Alış məbləği", money(purchase.totalQ)],
          ["Ödənilən", money(paidOf(purchase))],
          ["Qalan borc", money(remaining)],
          ["Ümumi çəki", grams(products.reduce((sum, p) => sum + p.mg, 0))],
        ]}
      />
      <Card title="Məhsullar">
        {products.map((p) => (
          <p key={p.id} className="flex justify-between gap-2">
            <span className="truncate">
              {p.code} · {tr(p.name)}
            </span>
            <span className="shrink-0 tabular-nums">{money(p.costQ)}</span>
          </p>
        ))}
      </Card>
      <Card title="Ödənişlər">
        {purchase.payments.map((p, i) => (
          <p key={i} className="flex justify-between text-xs">
            <span>
              {p.date} · {tr(p.method)}
            </span>
            <span className="tabular-nums">{money(p.amountQ)}</span>
          </p>
        ))}
        {remaining > 0 && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Input
                label="Məbləğ (AZN)"
                inputMode="decimal"
                value={text}
                onChange={(e) => setText(e.target.value)}
                error={valid ? "" : `${tr("Ən çox")} ${money(remaining)}`}
              />
              <Select
                label="Ödəniş üsulu"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                options={["Nağd", "Kart", "Köçürmə"]}
              />
            </div>
            <Button
              variant="solid"
              disabled={!valid}
              onClick={() => {
                update(
                  (d) =>
                    void byId(d.purchases, id)!.payments.push({
                      date: today,
                      amountQ: amount!,
                      method,
                    }),
                  "Təchizatçıya ödəniş qeydə alındı.",
                );
                setText(plain(remaining - amount!, 2));
              }}
            >
              {tr("Ödənişi qeydə al")}
            </Button>
          </>
        )}
      </Card>
    </>
  );
}

export function AddPurchase() {
  const { state, update } = useDemo();
  const active = state.suppliers.filter((s) => s.active);
  const linked = new Set(state.purchases.flatMap((p) => p.productIds));
  const free = state.products.filter(
    (p) => p.status === "stock" && !linked.has(p.id),
  );
  const [supplierId, setSupplier] = useState(active[0]?.id ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const totalQ = picked.reduce(
    (sum, id) => sum + byId(state.products, id)!.costQ,
    0,
  );
  return (
    <>
      <Select
        label="Təchizatçı"
        value={supplierId}
        onChange={(e) => setSupplier(e.target.value)}
        options={active.map((s): [string, string] => [s.id, s.name])}
      />
      <p className="text-xs text-(--ui-muted)">
        {tr("Stokdakı məhsulu alış sənədinə əlaqələndirin.")}
      </p>
      {free.map((p) => (
        <label key={p.id} className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2">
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
            <span className="truncate">
              {p.code} · {tr(p.name)}
            </span>
          </span>
          <span className="shrink-0 tabular-nums">{money(p.costQ)}</span>
        </label>
      ))}
      <p>
        {tr("Alış cəmi:")} <b>{money(totalQ)}</b>
      </p>
      <Button
        variant="solid"
        disabled={!supplierId || !picked.length}
        onClick={() =>
          update((d) => {
            const id = `p${Date.now()}`;
            d.purchases.unshift({
              id,
              supplierId,
              date: today,
              productIds: picked,
              totalQ,
              payments: [],
            });
            d.panel = { type: "purchase", id };
          }, "Alış qeydə alındı.")
        }
      >
        {tr("Alışı qeydə al")}
      </Button>
    </>
  );
}

export function AddSupplier({ id }: { id?: string }) {
  const { state, update } = useDemo();
  const current = id ? byId(state.suppliers, id) : undefined;
  const [form, setForm] = useState({
    name: current?.name ?? "",
    person: current?.person ?? "",
    phone: current?.phone ?? "",
  });
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!form.name.trim()) return;
        update((d) => {
          const fields = { ...form, name: form.name.trim() };
          if (id) Object.assign(byId(d.suppliers, id)!, fields);
          else
            d.suppliers.push({
              id: `v${Date.now()}`,
              ...fields,
              active: true,
            });
          d.panel = id ? { type: "supplier", id } : null;
        }, "Təchizatçı yadda saxlanıldı.");
      }}
    >
      <Input
        label="Təchizatçının adı"
        required
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
      />
      <Input
        label="Əlaqələndirici şəxs"
        value={form.person}
        onChange={(e) => setForm({ ...form, person: e.target.value })}
      />
      <Input
        label="Telefon"
        type="tel"
        value={form.phone}
        onChange={(e) => setForm({ ...form, phone: e.target.value })}
      />
      <Button variant="solid" type="submit">
        {tr("Yadda saxla")}
      </Button>
    </form>
  );
}
