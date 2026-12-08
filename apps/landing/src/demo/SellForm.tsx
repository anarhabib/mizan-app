import { tr } from "../i18n";
// Mirrors apps/web/src/features/sales/components/SaleForm.tsx.
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { byId, useDemo } from "./store";
import { fxRates, type Payment, type Product } from "./data";
import {
  grams,
  money,
  now,
  parseDecimal,
  plain,
  priceOf,
  rate,
  roundPrice,
  toAzn,
} from "./format";
import { Button, Input, Select } from "./ui";
import { SaleTotals } from "./shared";

interface Price {
  gram?: string;
  amount?: string;
}

interface Trade {
  purity: string;
  weight: string;
  override: string;
}

interface Tender {
  method: string;
  currency: string;
  amount: string;
  exchange: string;
}

const invalid = "Bu dəyəri yoxlayın. Kəsr hissəsini nöqtə ilə ayırın.";

export function SellForm({
  ids = [],
  setId,
}: {
  ids?: string[];
  setId?: string;
}) {
  const { state, update } = useDemo();
  const { roundStep, roundDirection, saleCurrencies, retailRates, scrapRates } =
    state.settings;
  const [picked, setPicked] = useState(ids);
  const [prices, setPrices] = useState<Record<string, Price>>({});
  const [picking, setPicking] = useState(false);
  const [search, setSearch] = useState("");
  const [trades, setTrades] = useState<Trade[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [pickingCustomer, setPickingCustomer] = useState(false);
  const [noPayment, setNoPayment] = useState(false);
  const [tenders, setTenders] = useState<Tender[]>([]);
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const set = setId ? byId(state.sets, setId) : undefined;
  const customer = byId(state.customers, customerId);
  const round = (value: number) => roundPrice(value, roundStep, roundDirection);

  /** Same precedence as the app: typed amount, fixed price, then gram rate. */
  function priced(product: Product) {
    const entry = prices[product.id] ?? {};
    const storeRate = retailRates[product.purity];
    const gram = entry.gram ?? (storeRate ? plain(storeRate, 4) : "");
    const gramRate = parseDecimal(gram, 4);
    const calculated = gramRate
      ? round(priceOf(product.mg, gramRate))
      : undefined;
    const suggested = product.fixedQ ?? calculated;
    const text =
      entry.amount ?? (suggested !== undefined ? plain(suggested, 2) : "");
    return {
      entry,
      storeRate,
      gram,
      gramRate,
      calculated,
      text,
      amount: parseDecimal(text, 2),
    };
  }

  const setPrice = (id: string, next: Price) =>
    setPrices({ ...prices, [id]: next });

  const products = picked.map((id) => byId(state.products, id)!);
  const amounts = products.map((p) => priced(p).amount);
  const total = amounts.reduce<number>((sum, a) => sum + (a ?? 0), 0);

  const tradeLines = trades.map((trade) => {
    const mg = parseDecimal(trade.weight, 3);
    const applied = scrapRates[Number(trade.purity)];
    const calculated = mg && applied ? round(priceOf(mg, applied)) : undefined;
    const override = trade.override
      ? parseDecimal(trade.override, 2)
      : undefined;
    return {
      mg,
      applied,
      calculated,
      accepted: override === null ? undefined : (override ?? calculated),
      overridden: override !== undefined,
    };
  });
  const tradeQ = tradeLines.reduce((sum, t) => sum + (t.accepted ?? 0), 0);
  const due = Math.max(0, total - tradeQ);

  const converted = tenders.map((tender) => {
    const minor = parseDecimal(tender.amount, 2);
    const exchange = parseDecimal(tender.exchange, 4);
    return minor && exchange ? toAzn(minor, exchange) : undefined;
  });
  const paid = tenders.length
    ? converted.reduce<number>((sum, value) => sum + (value ?? 0), 0)
    : noPayment
      ? 0
      : due;
  const debt = Math.max(0, due - paid);
  const overpaid = paid > due;

  const valid =
    amounts.every(Boolean) &&
    tradeLines.every((t) => t.accepted !== undefined) &&
    converted.every((value) => value !== undefined) &&
    !overpaid;
  const needsCustomer = debt > 0 && !customer;
  const losses = products
    .map((p, i) => ({ product: p, amount: amounts[i] ?? 0 }))
    .filter(({ product, amount }) => amount && amount < product.costQ);

  function record() {
    update((draft) => {
      const id = `s${Date.now()}`;
      const payments: Payment[] = tenders.length
        ? tenders.map((tender, i) => ({
            date: now,
            aznQ: converted[i]!,
            label: "Satış ödənişi",
            method: tender.method,
            original:
              tender.currency === "AZN"
                ? undefined
                : money(parseDecimal(tender.amount, 2)!, tender.currency),
          }))
        : paid
          ? [
              {
                date: now,
                aznQ: paid,
                label: "Satış ödənişi",
                method: "Nağd",
              },
            ]
          : [];
      draft.sales.unshift({
        id,
        date: now,
        setName: set?.name,
        lines: picked.map((productId, i) => ({
          productId,
          amountQ: amounts[i]!,
        })),
        tradeQ,
        trades: trades.map((trade, i) => ({
          purity: Number(trade.purity),
          mg: tradeLines[i].mg!,
          acceptedQ: tradeLines[i].accepted!,
          overridden: tradeLines[i].overridden,
        })),
        customerId: customerId || undefined,
        payments,
      });
      for (const productId of picked)
        byId(draft.products, productId)!.status = "sold";
      draft.page = "sales";
      draft.panel = { type: "sale", id };
    }, "Satış qeydə alındı. Satılan məhsul kataloqdan avtomatik çıxdı.");
  }

  function submit() {
    setTried(true);
    if (!valid || needsCustomer) return;
    if (debt || losses.length) setConfirming(true);
    else record();
  }

  if (confirming)
    return (
      <>
        <h5 className="font-medium">{tr("Satışı təsdiqlə")}</h5>
        {debt > 0 && (
          <>
            <p className="text-(--ui-muted)">
              {tr(
                "Qalan məbləğin müştəri borcu kimi qeydə alınacağını təsdiqləyin.",
              )}
            </p>
            <SaleTotals total={total} trade={tradeQ} paid={paid} debt={debt} />
          </>
        )}
        {losses.length > 0 && (
          <>
            <p className="text-(--ui-muted)">
              {state.owner
                ? tr(
                    "Bəzi məhsullar alış dəyərindən aşağı qiymətə satılır. Satışı qeyd etməzdən əvvəl gözlənilən zərəri yoxlayın.",
                  )
                : tr(
                    "Satış məlumatlarını yoxlayın və satışı qeyd etmək istədiyinizi təsdiqləyin.",
                  )}
            </p>
            {state.owner &&
              losses.map(({ product, amount }) => (
                <p key={product.id} className="ui-card">
                  <b>{product.code}</b> {tr("· gözlənilən zərər")}{" "}
                  <span className="text-(--bad-fg)">
                    {money(product.costQ - amount)}
                  </span>
                </p>
              ))}
          </>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={() => setConfirming(false)}>{tr("Ləğv et")}</Button>
          <Button variant="solid" onClick={record}>
            {tr("Təsdiqlə və satışı qeyd et")}
          </Button>
        </div>
      </>
    );

  if (pickingCustomer)
    return (
      <CustomerPicker
        close={() => setPickingCustomer(false)}
        select={(id) => {
          setCustomerId(id);
          setPickingCustomer(false);
        }}
      />
    );

  const needle = search.trim().toLocaleLowerCase("az");
  const others = state.products.filter(
    (p) =>
      p.status === "stock" &&
      !picked.includes(p.id) &&
      `${p.code} ${p.name} ${tr(p.name)}`
        .toLocaleLowerCase("az")
        .includes(needle),
  );

  return (
    <div className="grid gap-5">
      {set ? (
        <div className="grid gap-1 border-b border-(--ui-border) pb-3">
          <h5 className="font-medium">{tr(set.name)}</h5>
          <p className="text-(--ui-muted)">
            {picked.length === set.productIds.length
              ? `${tr("Tam dəst")} · ${picked.length} ${tr("məhsul")}`
              : `${picked.length} ${tr("seçilmiş məhsul")}`}
          </p>
        </div>
      ) : (
        products[0] && (
          <div className="grid gap-2 border-b border-(--ui-border) pb-4">
            <h5 className="font-medium">{tr(products[0].name)}</h5>
            <p className="text-(--ui-muted)">{products[0].code}</p>
          </div>
        )
      )}

      {products.map((product, index) => {
        const price = priced(product);
        const boxed = index > 0;
        return (
          <div
            key={product.id}
            className={boxed ? "ui-card grid gap-3" : "grid gap-3"}
          >
            <div>
              {(boxed || set) && (
                <p className="font-medium">
                  {product.code} · {tr(product.name)}
                </p>
              )}
              <p className="text-(--ui-muted)">
                {tr("Ümumi çəki")} {grams(product.mg)} {tr("· Əyar")}{" "}
                {product.purity}
              </p>
              <p className="text-(--ui-muted)">
                {tr("Qızıl ərintisinin xalis çəkisi")} {grams(product.mg)}
              </p>
            </div>
            {product.fixedQ && (
              <p>
                {tr("Məhsulun sabit qiyməti")} {money(product.fixedQ)}
              </p>
            )}
            {price.storeRate ? (
              <p>
                {tr("Mağazanın satış qiyməti")} {rate(price.storeRate)}{" "}
                {tr("/ q")}
              </p>
            ) : (
              <p className="text-xs text-(--ui-muted)">
                {tr(
                  "Mağaza qiyməti əlçatan deyil. Razılaşdırılmış məbləği və ya qram qiymətini daxil edin.",
                )}
              </p>
            )}
            <Input
              label="1 qramın satış qiyməti (AZN)"
              inputMode="decimal"
              value={price.gram}
              error={price.gram && !price.gramRate ? invalid : ""}
              onChange={(e) =>
                setPrice(product.id, {
                  ...price.entry,
                  gram: e.target.value,
                })
              }
            />
            {price.calculated !== undefined && (
              <p>
                {product.fixedQ
                  ? tr("Yalnız qızılın təxmini dəyəri")
                  : tr("Hesablanmış məbləğ")}{" "}
                {money(price.calculated)}
              </p>
            )}
            {price.entry.gram !== undefined && (
              <Button
                className="justify-self-start"
                onClick={() =>
                  setPrice(product.id, { amount: price.entry.amount })
                }
              >
                {tr("Mağaza qiymətini bərpa et")}
              </Button>
            )}
            {price.entry.amount !== undefined && (
              <Button
                className="justify-self-start"
                onClick={() => setPrice(product.id, { gram: price.entry.gram })}
              >
                {product.fixedQ
                  ? tr("Məhsulun sabit qiymətindən istifadə et")
                  : tr("Hesablanmış məbləği istifadə et")}
              </Button>
            )}
            <Input
              label="Razılaşdırılmış yekun satış məbləği (AZN)"
              inputMode="decimal"
              value={price.text}
              error={tried && !price.amount ? invalid : ""}
              onChange={(e) =>
                setPrice(product.id, {
                  ...price.entry,
                  amount: e.target.value,
                })
              }
            />
            {boxed && !set && (
              <Button
                variant="ghost"
                className="justify-self-start"
                onClick={() =>
                  setPicked(picked.filter((id) => id !== product.id))
                }
              >
                <Trash2 size={14} /> {tr("Məhsulu çıxar")}
              </Button>
            )}
          </div>
        );
      })}

      {!set &&
        (picking ? (
          <div className="ui-card grid gap-2">
            <Input
              label="Stokda olan məhsulları axtar"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <ul className="max-h-48 overflow-y-auto">
              {others.map((p) => (
                <li key={p.id}>
                  <Button
                    variant="ghost"
                    className="w-full justify-start!"
                    onClick={() => {
                      setPicked([...picked, p.id]);
                      setPicking(false);
                      setSearch("");
                    }}
                  >
                    {p.code} · {tr(p.name)}
                  </Button>
                </li>
              ))}
            </ul>
            {!others.length && <p>{tr("Uyğun məhsul tapılmadı.")}</p>}
            <Button onClick={() => setPicking(false)}>{tr("Ləğv et")}</Button>
          </div>
        ) : (
          <Button
            className="justify-self-start"
            onClick={() => setPicking(true)}
          >
            <Plus size={14} /> {tr("Məhsul əlavə et")}
          </Button>
        ))}

      <section className="ui-section">
        <h5 className="font-medium">{tr("Köhnə qızıl qəbulu")}</h5>
        {trades.map((trade, index) => {
          const line = tradeLines[index];
          const change = (next: Partial<Trade>) =>
            setTrades(
              trades.map((t, i) => (i === index ? { ...t, ...next } : t)),
            );
          return (
            <div key={index} className="ui-card grid gap-3">
              <Select
                label="Əyar"
                value={trade.purity}
                onChange={(e) => change({ purity: e.target.value })}
                options={Object.entries(scrapRates).map(
                  ([purity, value]): [string, string] => [
                    purity,
                    `${purity} · ${rate(value)}/q`,
                  ],
                )}
              />
              <Input
                label="Çəki (q)"
                inputMode="decimal"
                value={trade.weight}
                error={tried && !line.mg ? invalid : ""}
                onChange={(e) => change({ weight: e.target.value })}
              />
              <Input
                label="Əl ilə təyin edilən məbləğ (istəyə bağlı) (AZN)"
                inputMode="decimal"
                value={trade.override}
                onChange={(e) => change({ override: e.target.value })}
              />
              {line.accepted !== undefined && (
                <dl className="grid grid-cols-2 gap-3">
                  {[
                    ["Bir qramın tarifi", `${rate(line.applied)} / q`],
                    ["Hesablanmış dəyər", money(line.calculated ?? 0)],
                    ["Qəbul edilən dəyər", money(line.accepted)],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-(--ui-muted)">{tr(label)}</dt>
                      <dd className="tabular-nums">{tr(value)}</dd>
                    </div>
                  ))}
                </dl>
              )}
              <Button
                variant="ghost"
                className="justify-self-start"
                onClick={() => setTrades(trades.filter((_, i) => i !== index))}
              >
                <Trash2 size={14} /> {tr("Qəbul sətrini sil")}
              </Button>
            </div>
          );
        })}
        <Button
          className="justify-self-start"
          onClick={() =>
            setTrades([...trades, { purity: "585", weight: "", override: "" }])
          }
        >
          <Plus size={14} /> {tr("Köhnə qızıl əlavə et")}
        </Button>
      </section>

      <section className="ui-section">
        <h5 className="font-medium">{tr("Müştəri (istəyə bağlı)")}</h5>
        {customer && (
          <p>
            {customer.name} · {customer.phone}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setPickingCustomer(true)}>
            {customer ? tr("Müştərini dəyiş") : tr("Müştəri seç")}
          </Button>
          {customer && (
            <Button variant="ghost" onClick={() => setCustomerId("")}>
              {tr("Müştərini çıxar")}
            </Button>
          )}
        </div>
        {tried && needsCustomer && (
          <p role="alert" className="text-(--bad-fg)">
            {tr("Borc yazmaq üçün müştəri seçin.")}
          </p>
        )}
      </section>

      <section className="ui-section">
        <h5 className="font-medium">{tr("Ödəniş")}</h5>
        {!tenders.length && (
          <label className="flex min-h-9 items-center gap-3 font-medium">
            <input
              type="checkbox"
              checked={noPayment}
              onChange={(e) => setNoPayment(e.target.checked)}
            />
            {tr("Satış zamanı ödəniş yoxdur")}
          </label>
        )}
        {!noPayment && !tenders.length && (
          <p className="text-(--ui-muted)">
            {tr(
              "Dəyişmədən sonra qalan məbləğ AZN ilə nağd ödəniş kimi qeydə alınacaq.",
            )}
          </p>
        )}
        {tenders.map((tender, index) => {
          const change = (next: Partial<Tender>) =>
            setTenders(
              tenders.map((t, i) => (i === index ? { ...t, ...next } : t)),
            );
          return (
            <div key={index} className="ui-card grid gap-3">
              <div className="grid grid-cols-2 gap-2">
                <Select
                  label="Ödəniş üsulu"
                  value={tender.method}
                  onChange={(e) => change({ method: e.target.value })}
                  options={["Nağd", "Kart", "Bank köçürməsi"]}
                />
                <Select
                  label="Ödəniş valyutası"
                  value={tender.currency}
                  onChange={(e) =>
                    change({
                      currency: e.target.value,
                      exchange: plain(fxRates[e.target.value], 4),
                    })
                  }
                  options={saleCurrencies}
                />
                <Input
                  label={`${tr("Ödəniş məbləği")} (${tender.currency})`}
                  inputMode="decimal"
                  value={tender.amount}
                  error={tried && !converted[index] ? invalid : ""}
                  onChange={(e) => change({ amount: e.target.value })}
                />
                {tender.currency !== "AZN" && (
                  <Input
                    label="Məzənnə"
                    inputMode="decimal"
                    value={tender.exchange}
                    hint={`1 ${tender.currency} = AZN. ${tr("Məzənnəni daxil edin.")}`}
                    onChange={(e) => change({ exchange: e.target.value })}
                  />
                )}
              </div>
              {tender.currency !== "AZN" && converted[index] && (
                <p className="text-(--ui-muted)">
                  {tr("AZN ekvivalenti")} {money(converted[index])}
                </p>
              )}
              <Button
                variant="ghost"
                className="justify-self-start"
                onClick={() => {
                  setTenders(tenders.filter((_, i) => i !== index));
                  setNoPayment(true);
                }}
              >
                <Trash2 size={14} /> {tr("Ödənişi sil")}
              </Button>
            </div>
          );
        })}
        <Button
          className="justify-self-start"
          onClick={() => {
            setTenders([
              ...tenders,
              { method: "Nağd", currency: "AZN", amount: "", exchange: "1" },
            ]);
            setNoPayment(false);
          }}
        >
          <Plus size={14} /> {tr("Ödəniş əlavə et")}
        </Button>
        <SaleTotals total={total} trade={tradeQ} paid={paid} debt={debt} />
        {overpaid && (
          <p role="alert" className="text-(--bad-fg)">
            {tr("Ödəniş qalıq borcdan çoxdur.")}
          </p>
        )}
        {tradeQ > total && total > 0 && (
          <p>
            {tr("Nağd ödəniləcək məbləğ:")} <b>{money(tradeQ - total)}</b>
          </p>
        )}
      </section>

      <Button variant="solid" className="justify-self-start" onClick={submit}>
        {tr("Satışı qeyd et")}
      </Button>
    </div>
  );
}

function CustomerPicker({
  close,
  select,
}: {
  close: () => void;
  select: (id: string) => void;
}) {
  const { state, update } = useDemo();
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const needle = search.trim().toLocaleLowerCase("az");

  if (creating)
    return (
      <div className="grid gap-3">
        <h5 className="font-medium">{tr("Müştəri əlavə et")}</h5>
        <Input
          label="Ad"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Input
          label="Telefon nömrəsi"
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <div className="flex justify-end gap-2">
          <Button onClick={() => setCreating(false)}>{tr("Ləğv et")}</Button>
          <Button
            variant="solid"
            disabled={!name.trim() || !phone.trim()}
            onClick={() => {
              const id = `c${Date.now()}`;
              update((draft) => {
                draft.customers.push({
                  id,
                  name: name.trim(),
                  phone: phone.trim(),
                  note: "",
                });
              });
              select(id);
            }}
          >
            {tr("Yadda saxla")}
          </Button>
        </div>
      </div>
    );

  return (
    <div className="grid gap-3">
      <h5 className="font-medium">{tr("Müştəri seç")}</h5>
      <div className="flex flex-wrap gap-2">
        <Button onClick={close}>{tr("Ləğv et")}</Button>
        <Button variant="solid" onClick={() => setCreating(true)}>
          <Plus size={14} /> {tr("Müştəri əlavə et")}
        </Button>
      </div>
      <Input
        label="Ada və ya telefona görə axtar"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {state.customers
        .filter((c) =>
          `${c.name} ${c.phone}`.toLocaleLowerCase("az").includes(needle),
        )
        .map((c) => (
          <Button
            key={c.id}
            variant="ghost"
            className="w-full justify-between!"
            onClick={() => select(c.id)}
          >
            <span>{c.name}</span>
            <span className="text-(--ui-muted)">{c.phone}</span>
          </Button>
        ))}
    </div>
  );
}
