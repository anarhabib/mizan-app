import { locale, tr } from "../i18n";
// Mirrors the list, set picker and receipt in apps/web/src/features/sales.
import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  byId,
  isReturned,
  saleDebt,
  salePaid,
  saleTotal,
  useDemo,
} from "./store";
import type { Sale } from "./data";
import { grams, money, now, parseDecimal, plain } from "./format";
import { Badge, Button, Input, Select } from "./ui";
import { SaleTotals, Thumb } from "./shared";

const actor = "Rəşad Əliyev"; // translated where shown

function statusOf(sale: Sale) {
  if (!saleDebt(sale)) return "paid";
  return salePaid(sale) || sale.tradeQ ? "partial" : "unpaid";
}

function PayBadge({ sale }: { sale: Sale }) {
  if (isReturned(sale)) return <Badge>{tr("Qaytarılıb")}</Badge>;
  const status = statusOf(sale);
  if (status === "paid") return <Badge tone="good">{tr("Ödənilib")}</Badge>;
  return status === "partial" ? (
    <Badge tone="warn">{tr("Qismən ödənilib")}</Badge>
  ) : (
    <Badge tone="bad">{tr("Ödənilməyib")}</Badge>
  );
}

/** "dd.mm.yyyy hh:mm" → "yyyy-mm-dd", to compare with date inputs. */
const isoDay = (date: string) =>
  date.slice(0, 10).split(".").reverse().join("-");

export function Sales() {
  const { state, open } = useDemo();
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [status, setStatus] = useState("");
  const [size, setSize] = useState(10);
  const [page, setPage] = useState(0);

  const inPeriod = state.sales.filter(
    (s) => (!from || isoDay(s.date) >= from) && (!to || isoDay(s.date) <= to),
  );
  const live = inPeriod.filter((s) => !isReturned(s));
  const needle = query.trim().toLocaleLowerCase("az");
  const rows = inPeriod.filter((sale) => {
    const text = sale.lines
      .map((line) => byId(state.products, line.productId)!)
      .map((p) => `${p.code} ${p.name} ${tr(p.name)}`)
      .join(" ");
    return (
      text.toLocaleLowerCase("az").includes(needle) &&
      (!status || (!isReturned(sale) && statusOf(sale) === status))
    );
  });
  const last = Math.max(0, Math.ceil(rows.length / size) - 1);
  const current = Math.min(page, last);
  const shown = rows.slice(current * size, (current + 1) * size);

  const view = (sale: Sale) => {
    const product = byId(state.products, sale.lines[0].productId)!;
    return {
      product,
      more:
        sale.lines.length > 1
          ? `+${sale.lines.length - 1} ${tr("məhsul")}`
          : "",
    };
  };

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="ui-title">{tr("Satışlar")}</h3>
        <Button variant="solid" onClick={() => open({ type: "pickSet" })}>
          {tr("Zinət əşyası dəsti sat")}
        </Button>
      </div>

      <section className="ui-card grid gap-2">
        <h4 className="font-medium">{tr("Satış icmalı")}</h4>
        <p className="text-xs text-(--ui-muted)">
          {from || to
            ? `${from || "…"} – ${to || "…"}`
            : tr("Bütün satış tarixləri")}
        </p>
        <dl className="grid grid-cols-2 gap-2 @2xl:grid-cols-5">
          {[
            ["Tamamlanmış satışlar", live.length],
            [
              "Satış məbləği",
              money(live.reduce((sum, s) => sum + saleTotal(s), 0)),
            ],
            [
              "Alınan ödənişlər",
              money(live.reduce((sum, s) => sum + salePaid(s), 0)),
            ],
            [
              "Qalıq borc",
              money(live.reduce((sum, s) => sum + saleDebt(s), 0)),
            ],
            [
              "Satılan məhsullar",
              live.reduce(
                (sum, s) => sum + s.lines.filter((l) => !l.returned).length,
                0,
              ),
            ],
          ].map(([label, value]) => (
            <div key={label} className="rounded-md bg-(--ui-muted-bg) p-2">
              <dt className="text-[0.6875rem] text-(--ui-muted)">
                {tr(label)}
              </dt>
              <dd className="font-semibold tabular-nums">{tr(value)}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div
        role="search"
        className="ui-card grid grid-cols-2 items-end gap-2 @2xl:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))]"
      >
        <div className="col-span-2 @2xl:col-span-1">
          <Input
            label="Satışlarda axtar"
            type="search"
            placeholder="Məhsulun adı və ya kodu"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <Input
          label="Satışın başlanğıc tarixi"
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
        />
        <Input
          label="Satışın bitmə tarixi"
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
        />
        <Select
          label="Ödəniş statusu"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          options={[
            ["", "Bütün statuslar"],
            ["paid", "Ödənilib"],
            ["partial", "Qismən ödənilib"],
            ["unpaid", "Ödənilməyib"],
          ]}
        />
        {(query || from || to || status) && (
          <Button
            variant="ghost"
            className="justify-self-start"
            onClick={() => {
              setQuery("");
              setFrom("");
              setTo("");
              setStatus("");
            }}
          >
            {tr("Filtrləri təmizlə")}
          </Button>
        )}
      </div>

      {!shown.length && (
        <p className="ui-card">{tr("Uyğun satış tapılmadı")}</p>
      )}

      {shown.length > 0 && (
        <div className="ui-card hidden overflow-x-auto p-0! @2xl:block">
          <table className="ui-table" aria-label={tr("Satışlar")}>
            <thead>
              <tr>
                <th scope="col">{tr("Məhsulun kodu")}</th>
                <th scope="col">{tr("Məhsulun adı")}</th>
                <th scope="col" className="hidden @3xl:table-cell">
                  {tr("Kateqoriya")}
                </th>
                <th scope="col">{tr("Satış tarixi")}</th>
                <th scope="col" className="text-right!">
                  {tr("Satış üzrə cəmi")}
                </th>
                <th scope="col">{tr("Ödəniş statusu")}</th>
                <th scope="col">
                  <span className="sr-only">{tr("Satış təfərrüatları")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.map((sale) => {
                const { product, more } = view(sale);
                return (
                  <tr key={sale.id}>
                    <td className="text-xs text-(--ui-muted)">
                      {product.code}
                    </td>
                    <td className="w-full font-medium">
                      <span className="flex items-center gap-2">
                        <Thumb product={product} />
                        <span>
                          {tr(product.name)}{" "}
                          <span className="text-xs font-normal text-(--ui-muted)">
                            {tr(more)}
                          </span>
                        </span>
                      </span>
                    </td>
                    <td className="hidden text-(--ui-muted) @3xl:table-cell">
                      {tr(product.category)}
                    </td>
                    <td className="text-xs whitespace-nowrap text-(--ui-muted)">
                      {sale.date}
                    </td>
                    <td className="text-right whitespace-nowrap tabular-nums">
                      {money(saleTotal(sale))}
                    </td>
                    <td>
                      <PayBadge sale={sale} />
                    </td>
                    <td>
                      <Button
                        variant="ghost"
                        className="px-2!"
                        aria-label={`${tr("Satış təfərrüatları")} · ${product.code}`}
                        onClick={() => open({ type: "sale", id: sale.id })}
                      >
                        <ChevronRight size={14} />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {shown.length > 0 && (
        <ul className="ui-card overflow-hidden p-0! @2xl:hidden">
          {shown.map((sale) => {
            const { product, more } = view(sale);
            return (
              <li
                key={sale.id}
                className="border-b border-(--ui-border) last:border-b-0"
              >
                <button
                  type="button"
                  onClick={() => open({ type: "sale", id: sale.id })}
                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-3 py-3 text-left"
                >
                  <span className="grid gap-1">
                    <span className="text-xs text-(--ui-muted)">
                      {product.code}
                    </span>
                    <span className="font-medium">
                      {tr(product.name)} {tr(more)}
                    </span>
                  </span>
                  <span className="text-right tabular-nums">
                    {money(saleTotal(sale))}
                  </span>
                  <span className="flex flex-wrap items-center gap-2 text-xs text-(--ui-muted)">
                    {sale.date}
                    <PayBadge sale={sale} />
                  </span>
                  <ChevronRight
                    size={14}
                    aria-hidden="true"
                    className="justify-self-end text-(--ui-muted)"
                  />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-2">
          {tr("Səhifədəki sətirlər")}
          <select
            className="ui-control w-auto!"
            value={size}
            onChange={(e) => {
              setSize(Number(e.target.value));
              setPage(0);
            }}
          >
            {[10, 20, 50].map((value) => (
              <option key={tr(value)}>{value}</option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <Button
            className="px-2!"
            aria-label={tr("Əvvəlki səhifə")}
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            <ChevronLeft size={14} />
          </Button>
          {tr("Səhifə")} {current + 1}
          <Button
            className="px-2!"
            aria-label={tr("Növbəti səhifə")}
            disabled={current >= last}
            onClick={() => setPage(current + 1)}
          >
            <ChevronRight size={14} />
          </Button>
        </div>
      </div>
    </div>
  );
}

export function SetPicker() {
  const { state, open } = useDemo();
  const [search, setSearch] = useState("");
  const needle = search.trim().toLocaleLowerCase("az");
  const complete = state.sets.filter(
    (set) =>
      set.name.toLocaleLowerCase("az").includes(needle) &&
      set.productIds.every(
        (id) => byId(state.products, id)!.status === "stock",
      ),
  );
  return (
    <>
      <Input
        label="Dəstləri axtar"
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      {complete.length ? (
        <ul className="ui-card overflow-hidden p-0!">
          {complete.map((set) => (
            <li
              key={set.id}
              className="border-b border-(--ui-border) last:border-b-0"
            >
              <button
                type="button"
                className="grid w-full gap-1 p-3 text-left hover:bg-(--ui-muted-bg)"
                onClick={() =>
                  open({ type: "sell", id: set.id, ids: set.productIds })
                }
              >
                <span className="font-medium">{tr(set.name)}</span>
                <span className="text-(--ui-muted)">
                  {tr("Tam dəst ·")} {set.productIds.length} {tr("məhsul")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status" className="text-(--ui-muted)">
          {tr("Satış üçün tam dəst yoxdur.")}
        </p>
      )}
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-(--ui-muted)">{tr(label)}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

function ProfitFacts({ amount, cost }: { amount: number; cost: number }) {
  const profit = amount - cost;
  const tone = profit < 0 ? "text-(--bad-fg)" : "text-(--good-fg)";
  const margin = Math.round((Math.abs(profit) * 10_000) / amount);
  return (
    <>
      <Fact label="Ümumi alış dəyəri">{money(cost)}</Fact>
      <Fact label={profit < 0 ? "Ümumi zərər" : "Ümumi mənfəət"}>
        <span className={`font-medium ${tone}`}>{money(profit)}</span>
      </Fact>
      <Fact label="Mənfəət marjası">
        <span className={`tabular-nums ${tone}`}>
          {profit < 0 && "−"}
          {plain(margin, 2).replace(".", locale() === "en" ? "." : ",")}%
        </span>
      </Fact>
    </>
  );
}

export function SaleDetail({ id }: { id: string }) {
  const { state, open } = useDemo();
  const sale = byId(state.sales, id)!;
  const customer = byId(state.customers, sale.customerId ?? "");
  const [returning, setReturning] = useState(false);
  const live = sale.lines.filter((line) => !line.returned);
  const cost = (productId: string) => byId(state.products, productId)!.costQ;

  if (returning)
    return <ReturnForm sale={sale} close={() => setReturning(false)} />;

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-xs text-(--ui-muted)">{sale.date}</p>
        <PayBadge sale={sale} />
        {live.length < sale.lines.length && !isReturned(sale) && (
          <Badge>{tr("Qismən qaytarılıb")}</Badge>
        )}
        {customer && (
          <button
            type="button"
            className="underline underline-offset-4"
            onClick={() => open({ type: "customer", id: customer.id })}
          >
            {tr(customer.name)}
          </button>
        )}
      </div>
      <p className="text-(--ui-muted)">
        {tr("Qeyd edən:")} {tr(actor)}
      </p>
      {live.length > 0 && (
        <Button
          className="justify-self-start"
          onClick={() => setReturning(true)}
        >
          {tr("Qaytar")}
        </Button>
      )}

      <section className="ui-section">
        <h5 className="font-medium">{tr("Satılan məhsullar")}</h5>
        {sale.setName && (
          <p className="text-(--ui-muted)">
            {tr("Zinət əşyası dəsti:")} {tr(sale.setName)}
          </p>
        )}
        <ul className="ui-card p-0!">
          {sale.lines.map((line) => {
            const p = byId(state.products, line.productId)!;
            return (
              <li
                key={line.productId}
                className="grid gap-3 border-b border-(--ui-border) p-3 last:border-b-0"
              >
                <div className="grid justify-items-start gap-1">
                  <p className="font-medium">{tr(p.name)}</p>
                  <p className="text-xs text-(--ui-muted)">{p.code}</p>
                  {line.returned && <Badge>{tr("Qaytarılıb")}</Badge>}
                </div>
                <dl className="grid grid-cols-2 gap-3">
                  <Fact label="Kateqoriya">{tr(p.category)}</Fact>
                  <Fact label="Yekun satış qiyməti">{money(line.amountQ)}</Fact>
                  {state.owner && (
                    <>
                      <Fact label="Bir qramın alış qiyməti">
                        {money(Math.round((p.costQ * 1000) / p.mg))}
                      </Fact>
                      <ProfitFacts amount={line.amountQ} cost={p.costQ} />
                    </>
                  )}
                </dl>
              </li>
            );
          })}
        </ul>
      </section>

      {state.owner && sale.lines.length > 1 && live.length > 0 && (
        <section className="ui-section">
          <h5 className="font-medium">{tr("Satış üzrə mənfəət")}</h5>
          <dl className="grid grid-cols-2 gap-3">
            <ProfitFacts
              amount={saleTotal(sale)}
              cost={live.reduce((sum, l) => sum + cost(l.productId), 0)}
            />
          </dl>
        </section>
      )}

      <section className="ui-section">
        <h5 className="font-medium">{tr("Köhnə qızıl qəbulu")}</h5>
        {sale.trades?.length ? (
          <ul className="ui-card p-0!">
            {sale.trades.map((trade, i) => (
              <li
                key={i}
                className="border-b border-(--ui-border) p-3 last:border-b-0"
              >
                <dl className="grid grid-cols-2 gap-3">
                  <Fact label="Əyar">{trade.purity}</Fact>
                  <Fact label="Çəki">{grams(trade.mg)}</Fact>
                  <Fact
                    label={
                      trade.overridden
                        ? "Əl ilə təyin edilən məbləğ"
                        : "Qəbul edilən dəyər"
                    }
                  >
                    {money(trade.acceptedQ)}
                  </Fact>
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-(--ui-muted)">
            {tr("Köhnə qızıl qəbulu qeydə alınmayıb.")}
          </p>
        )}
      </section>

      <SaleTotals
        total={saleTotal(sale)}
        trade={sale.tradeQ}
        paid={salePaid(sale)}
        debt={saleDebt(sale)}
      />
      {saleDebt(sale) > 0 && sale.customerId && <DebtPayment sale={sale} />}

      <section className="ui-section">
        <h5 className="font-medium">{tr("Ödəniş tarixçəsi")}</h5>
        {sale.payments.length ? (
          <ul className="ui-card p-0!">
            {sale.payments.map((payment, i) => (
              <li
                key={i}
                className="grid gap-2 border-b border-(--ui-border) p-3 last:border-b-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium">{tr(payment.label)}</p>
                  <p className="text-xs text-(--ui-muted)">{payment.date}</p>
                </div>
                <dl className="grid grid-cols-2 gap-3">
                  <Fact label="Ödəniş məbləği">
                    {payment.original ?? money(payment.aznQ)}
                  </Fact>
                  <Fact label="Qeyd edən">{tr(actor)}</Fact>
                  {payment.method && (
                    <Fact label="Ödəniş üsulu">{tr(payment.method)}</Fact>
                  )}
                  {payment.original && (
                    <Fact label="Çevrilmiş ödəniş">{money(payment.aznQ)}</Fact>
                  )}
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-(--ui-muted)">{tr("Ödəniş qeydə alınmayıb.")}</p>
        )}
      </section>
    </div>
  );
}

function ReturnForm({ sale, close }: { sale: Sale; close: () => void }) {
  const { state, update } = useDemo();
  const live = sale.lines.filter((line) => !line.returned);
  const [picked, setPicked] = useState(live.map((line) => line.productId));
  const [reason, setReason] = useState("");
  const [reviewing, setReviewing] = useState(false);

  const returned = live
    .filter((line) => picked.includes(line.productId))
    .reduce((sum, line) => sum + line.amountQ, 0);
  const newTotal = saleTotal(sale) - returned;
  const newDue = Math.max(0, newTotal - sale.tradeQ);
  const refund = Math.max(0, salePaid(sale) - newDue);
  const canceled = Math.max(
    0,
    saleDebt(sale) - Math.max(0, newDue - salePaid(sale)),
  );

  function confirm() {
    update((draft) => {
      const target = byId(draft.sales, sale.id)!;
      for (const line of target.lines) {
        if (!picked.includes(line.productId)) continue;
        line.returned = true;
        byId(draft.products, line.productId)!.status = "stock";
      }
      if (refund)
        target.payments.push({
          date: now,
          aznQ: -refund,
          label: "Qaytarılan pul",
          method: "Nağd",
        });
    }, "Qaytarma qeydə alındı. Məhsul yenidən stokdadır.");
    close();
  }

  if (reviewing)
    return (
      <>
        <h5 className="font-medium">{tr("Qaytarmanı yoxla")}</h5>
        <dl className="ui-card grid grid-cols-2 gap-3">
          <Fact label="Qaytarılan məhsulların dəyəri">{money(returned)}</Fact>
          <Fact label="Silinən borc">{money(canceled)}</Fact>
          <Fact label="Qaytarılan pul">{money(refund)}</Fact>
          <Fact label="Səbəb">{reason}</Fact>
        </dl>
        <div className="flex flex-wrap justify-end gap-2">
          <Button onClick={() => setReviewing(false)}>
            {tr("Düzəliş et")}
          </Button>
          <Button variant="solid" onClick={confirm}>
            {tr("Təsdiqlə")}
          </Button>
        </div>
      </>
    );

  return (
    <>
      <h5 className="font-medium">{tr("Qaytar")}</h5>
      {live.map((line) => (
        <label key={line.productId} className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={picked.includes(line.productId)}
            onChange={(e) =>
              setPicked(
                e.target.checked
                  ? [...picked, line.productId]
                  : picked.filter((x) => x !== line.productId),
              )
            }
          />
          <span className="flex-1">
            {tr(byId(state.products, line.productId)!.name)}
          </span>
          <span className="tabular-nums">{money(line.amountQ)}</span>
        </label>
      ))}
      <Input
        label="Səbəb"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button onClick={close}>{tr("Ləğv et")}</Button>
        <Button
          variant="solid"
          disabled={!picked.length || !reason.trim()}
          onClick={() => setReviewing(true)}
        >
          {tr("Yoxla")}
        </Button>
      </div>
    </>
  );
}

export function DebtPayment({ sale }: { sale: Sale }) {
  const { update } = useDemo();
  const debt = saleDebt(sale);
  const [text, setText] = useState(plain(debt, 2));
  const amount = parseDecimal(text, 2);
  const valid = !!amount && amount <= debt;
  return (
    <div className="grid gap-2">
      <Input
        label="Borc ödənişi (AZN)"
        inputMode="decimal"
        value={text}
        onChange={(e) => setText(e.target.value)}
        error={
          valid ? "" : `${tr("0-dan böyük olmalıdır. Ən çox")} ${money(debt)}`
        }
      />
      <Button
        disabled={!valid}
        className="justify-self-start"
        onClick={() => {
          update(
            (draft) =>
              void byId(draft.sales, sale.id)!.payments.push({
                date: now,
                aznQ: amount!,
                label: "Borc ödənişi",
                method: "Nağd",
              }),
            "Ödəniş qeydə alındı.",
          );
          setText(plain(debt - amount!, 2));
        }}
      >
        {tr("Borc ödənişi et")}
      </Button>
    </div>
  );
}
