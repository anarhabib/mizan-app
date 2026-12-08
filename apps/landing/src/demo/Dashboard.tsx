import { tr } from "../i18n";
import { useState } from "react";
import {
  PackagePlus,
  ReceiptText,
  Search,
  SlidersHorizontal,
  UserPlus,
} from "lucide-react";
import { byId, isReturned, saleDebt, saleTotal, useDemo } from "./store";
import { money, rate } from "./format";
import { Button, Card, Select, Stats, Switch, Tabs } from "./ui";

const series = {
  "7": [3606, 3591, 3649, 3690, 3731, 3795, 3787, 3775],
  "30": [
    3480, 3512, 3495, 3540, 3571, 3558, 3604, 3591, 3649, 3731, 3795, 3775,
  ],
};

const groups = {
  gold: "Qızıl bazarı",
  fx: "Valyuta məzənnələri",
  store: "Mağazanın qızıl qiymətləri",
  stock: "Stok və borclar",
};

function Chart({ values }: { values: number[] }) {
  const low = Math.min(...values);
  const span = Math.max(...values) - low;
  const points = values
    .map(
      (value, i) =>
        `${(i / (values.length - 1)) * 300},${90 - ((value - low) / span) * 80}`,
    )
    .join(" ");
  return (
    <svg
      viewBox="0 0 300 100"
      role="img"
      aria-label={`${tr("Qiymət qrafiki")}: ${low}–${low + span} USD`}
      className="h-28 w-full"
      preserveAspectRatio="none"
    >
      {[10, 50, 90].map((y) => (
        <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="var(--ui-border)" />
      ))}
      <polyline
        points={points}
        fill="none"
        stroke="var(--ui-accent)"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export function Dashboard() {
  const { state, go, update } = useDemo();
  const [period, setPeriod] = useState<"7" | "30">("7");
  const [kind, setKind] = useState("retail");
  const [customize, setCustomize] = useState(false);
  const [shown, setShown] = useState({
    gold: true,
    fx: true,
    store: true,
    stock: true,
  });

  const stock = state.products.filter((product) => product.status === "stock");
  const debt = state.sales.reduce((sum, sale) => sum + saleDebt(sale), 0);
  const sold = state.sales.filter((sale) => !isReturned(sale));
  const profit = sold.reduce(
    (sum, sale) =>
      sum +
      saleTotal(sale) -
      sale.lines.reduce(
        (cost, line) =>
          cost +
          (line.returned ? 0 : byId(state.products, line.productId)!.costQ),
        0,
      ),
    0,
  );

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="ui-title">{tr("İdarə paneli")}</h3>
          <p className="text-xs text-(--ui-muted)">
            {tr("Xoş gəlmisiniz, Rəşad Əliyev")}
          </p>
        </div>
        <Button
          aria-expanded={customize}
          onClick={() => setCustomize(!customize)}
        >
          <SlidersHorizontal size={14} /> {tr("Fərdiləşdir")}
        </Button>
      </div>
      {customize && (
        <Card title="Paneldə göstər">
          {(Object.keys(groups) as (keyof typeof groups)[]).map((key) => (
            <Switch
              key={key}
              label={groups[key]}
              checked={shown[key]}
              onChange={(on) => setShown({ ...shown, [key]: on })}
            />
          ))}
        </Card>
      )}

      <div className="ui-card flex flex-wrap gap-2">
        <Button
          variant="solid"
          onClick={() =>
            update(
              (d) => void (d.page = "products"),
              "Satışa başlamaq üçün mövcud məhsul seçin.",
            )
          }
        >
          <ReceiptText size={14} /> {tr("Satış yarat")}
        </Button>
        {state.owner && (
          <Button onClick={() => go("products", { type: "addProduct" })}>
            <PackagePlus size={14} /> {tr("Məhsul əlavə et")}
          </Button>
        )}
        <Button onClick={() => go("products")}>
          <Search size={14} /> {tr("Məhsul tap")}
        </Button>
        <Button onClick={() => go("customers", { type: "addCustomer" })}>
          <UserPlus size={14} /> {tr("Müştəri əlavə et")}
        </Button>
        <Button onClick={() => go("customers")}>
          {tr("Ödənilməmiş borcları aç")}
        </Button>
        {state.owner && (
          <Button onClick={() => go("settings")}>
            {tr("Qızıl qiyməti ayarları")}
          </Button>
        )}
      </div>

      <div className="grid gap-3 @3xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {shown.gold && (
          <Card
            title="Qızıl bazarı · XAU/USD"
            action={
              <Tabs
                label="Qrafik dövrü"
                value={period}
                onChange={setPeriod}
                options={[
                  ["7", "7 gün"],
                  ["30", "30 gün"],
                ]}
              />
            }
          >
            <Stats
              items={[
                ["Beynəlxalq spot qiyməti", "3.774,91 USD"],
                ["Bir qram xalis qızıl", "206,32 AZN"],
              ]}
            />
            <Chart values={series[period]} />
          </Card>
        )}
        {shown.fx && (
          <Card title="Valyuta məzənnələri">
            <p className="text-xs text-(--ui-muted)">
              {tr("Rəsmi gündəlik məzənnələr · AMB")}
            </p>
            {[
              ["USD/AZN", "1,7000"],
              ["EUR/AZN", "1,8465"],
              ["TRY/AZN", "0,0333"],
            ].map(([pair, value]) => (
              <p
                key={pair}
                className="flex justify-between border-b border-(--ui-border) pb-2 last:border-b-0"
              >
                <span className="font-medium">{tr(pair)}</span>
                <span className="tabular-nums">
                  {tr(value)} {tr("AZN")}
                </span>
              </p>
            ))}
          </Card>
        )}
      </div>

      {shown.store && (
        <Card title="Mağazanın qızıl qiymətləri">
          <Select
            label="Qiymət növü"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            options={[
              ["retail", "Pərakəndə satış"],
              ["scrap", "Köhnə qızıl alışı"],
            ]}
          />
          <Stats
            items={state.settings.purities
              .filter((purity) => purity.active)
              .map((purity) => {
                const value =
                  state.settings[
                    kind === "retail" ? "retailRates" : "scrapRates"
                  ][purity.value];
                return [
                  `${purity.value} ${tr("əyar")} · 1 ${tr("q")}`,
                  value ? rate(value) : "Qaydasız",
                ];
              })}
          />
        </Card>
      )}

      {shown.stock && (
        <Card title="Stok və borclar">
          <Stats
            items={[
              ["Mövcud məhsullar", stock.length],
              ["Cari ödənilməmiş borc", money(debt)],
              ["Satış sayı", sold.length],
              ...(state.owner
                ? [["Ümumi mənfəət", money(profit)] as [string, string]]
                : []),
            ]}
          />
        </Card>
      )}
    </div>
  );
}
