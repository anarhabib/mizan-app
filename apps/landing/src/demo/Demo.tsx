import { tr } from "../i18n";
import { useEffect, useRef, type ReactNode } from "react";
import {
  LayoutDashboard,
  Moon,
  Package,
  ReceiptText,
  Settings as SettingsIcon,
  Sun,
  Truck,
  Users,
  X,
} from "lucide-react";
import wordmarkLight from "../../../web/src/assets/branding/misqal-03-flat-ends-wordmark-light.svg";
import wordmarkDark from "../../../web/src/assets/branding/misqal-03-flat-ends-wordmark-dark.svg";
import { byId, useDemo, type Page, type Panel, type State } from "./store";
import { Sheet, Tabs } from "./ui";
import { Dashboard } from "./Dashboard";
import {
  AddProduct,
  AddSet,
  ProductDetail,
  Products,
  SetDetail,
} from "./Products";
import { SaleDetail, Sales, SetPicker } from "./Sales";
import { SellForm } from "./SellForm";
import {
  AddCustomer,
  AddPurchase,
  AddSupplier,
  CustomerDetail,
  Customers,
  PurchaseDetail,
  SupplierDetail,
  Suppliers,
} from "./People";
import { Settings } from "./Settings";

const pages: {
  id: Page;
  label: string;
  icon: typeof Users;
  ownerOnly?: boolean;
}[] = [
  { id: "panel", label: "Panel", icon: LayoutDashboard },
  { id: "products", label: "Məhsullar", icon: Package },
  { id: "sales", label: "Satışlar", icon: ReceiptText },
  { id: "customers", label: "Müştərilər", icon: Users },
  { id: "suppliers", label: "Təchizat", icon: Truck, ownerOnly: true },
  { id: "settings", label: "Ayarlar", icon: SettingsIcon, ownerOnly: true },
];

const screens = {
  panel: Dashboard,
  products: Products,
  sales: Sales,
  customers: Customers,
  suppliers: Suppliers,
  settings: Settings,
};

function panelView(state: State, panel: Panel): [string, ReactNode] {
  const id = panel.id!;
  switch (panel.type) {
    case "product":
      return [byId(state.products, id)!.name, <ProductDetail id={id} />];
    case "addProduct":
      return ["Məhsul əlavə et", <AddProduct />];
    case "editProduct":
      return ["Məhsulu redaktə et", <AddProduct id={id} />];
    case "editCustomer":
      return ["Müştərini redaktə et", <AddCustomer id={id} />];
    case "editSupplier":
      return ["Təchizatçını redaktə et", <AddSupplier id={id} />];
    case "sell":
      return ["Sat", <SellForm ids={panel.ids} setId={panel.id} />];
    case "pickSet":
      return ["Tam dəsti seçin", <SetPicker />];
    case "sale":
      return ["Satış təfərrüatları", <SaleDetail id={id} />];
    case "set":
      return [byId(state.sets, id)!.name, <SetDetail id={id} />];
    case "addSet":
      return ["Dəst yarat", <AddSet />];
    case "customer":
      return [byId(state.customers, id)!.name, <CustomerDetail id={id} />];
    case "addCustomer":
      return ["Müştəri əlavə et", <AddCustomer />];
    case "supplier":
      return [byId(state.suppliers, id)!.name, <SupplierDetail id={id} />];
    case "addSupplier":
      return ["Təchizatçı əlavə et", <AddSupplier />];
    case "purchase":
      return ["Alış", <PurchaseDetail id={id} />];
    case "addPurchase":
      return ["Alışı qeydə al", <AddPurchase />];
  }
}

export function Demo({ onShowCatalog }: { onShowCatalog: () => void }) {
  const { state, update, go, open } = useDemo();
  const Screen = screens[state.page];
  const scroller = useRef<HTMLDivElement>(null);
  const panel = state.panel && panelView(state, state.panel);
  const nav = pages.filter((p) => state.owner || !p.ownerOnly);

  useEffect(() => {
    scroller.current?.scrollTo(0, 0);
  }, [state.page]);

  return (
    <div className={`app-window @container ${state.dark ? "dark" : ""}`}>
      <div className="relative flex h-full min-h-0 flex-col @3xl:flex-row">
        <aside
          inert={!!panel}
          className="hidden w-44 shrink-0 flex-col gap-1 border-r border-(--ui-border) bg-(--ui-card) p-2 @3xl:flex"
        >
          <img
            src={state.dark ? wordmarkDark : wordmarkLight}
            alt={tr("Misqal")}
            className="mx-1 my-2 h-7 self-start"
          />
          <nav aria-label={tr("Demo naviqasiyası")} className="grid gap-1">
            {nav.map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                className="ui-nav"
                aria-current={state.page === id ? "page" : undefined}
                onClick={() => go(id)}
              >
                <Icon size={15} /> {tr(label)}
              </button>
            ))}
          </nav>
        </aside>

        <div inert={!!panel} className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-(--ui-border) bg-(--ui-card) px-3 py-1.5">
            <span className="truncate font-medium">{state.catalog.name}</span>
            <div className="flex items-center gap-2">
              <Tabs
                label="Görünüş rejimi"
                value={state.owner ? "owner" : "staff"}
                onChange={(value) =>
                  update((d) => {
                    d.owner = value === "owner";
                    if (
                      !d.owner &&
                      (d.page === "suppliers" || d.page === "settings")
                    )
                      d.page = "panel";
                  })
                }
                options={[
                  ["owner", "Sahib"],
                  ["staff", "Satıcı"],
                ]}
              />
              <button
                type="button"
                className="ui-btn ui-btn-ghost px-2!"
                aria-label={tr(
                  state.dark ? "Açıq rejimə keç" : "Qaranlıq rejimə keç",
                )}
                onClick={() => update((d) => void (d.dark = !d.dark))}
              >
                {state.dark ? <Sun size={15} /> : <Moon size={15} />}
              </button>
            </div>
          </div>
          <div
            ref={scroller}
            className="@container min-h-0 flex-1 overflow-y-auto p-3"
          >
            <Screen />
          </div>
        </div>

        <nav
          inert={!!panel}
          aria-label={tr("Demo naviqasiyası")}
          className="grid auto-cols-fr grid-flow-col border-t border-(--ui-border) bg-(--ui-card) @3xl:hidden"
        >
          {nav.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className="ui-bottom-nav"
              aria-current={state.page === id ? "page" : undefined}
              onClick={() => go(id)}
            >
              <Icon size={17} />
              <span className="w-full truncate">{tr(label)}</span>
            </button>
          ))}
        </nav>

        <div
          className={
            state.notice
              ? "absolute inset-x-2 bottom-16 z-30 flex flex-wrap items-center gap-2 rounded-lg border border-(--good-fg)/30 bg-(--good-bg) p-2 text-xs text-(--good-fg) shadow-lg @3xl:right-auto @3xl:bottom-3 @3xl:left-3 @3xl:max-w-sm"
              : "sr-only"
          }
        >
          <p role="status" className="min-w-40 flex-1">
            {tr(state.notice)}
          </p>
          {state.notice && (
            <>
              {/kataloq|stok|Məhsul|Dəyişiklik/.test(state.notice) && (
                <button
                  type="button"
                  className="ui-btn ui-btn-solid xl:hidden"
                  onClick={onShowCatalog}
                >
                  {tr("Kataloqa bax")}
                </button>
              )}
              <button
                type="button"
                className="ui-btn ui-btn-ghost px-2!"
                aria-label={tr("Bildirişi bağla")}
                onClick={() => update(() => {})}
              >
                <X size={14} />
              </button>
            </>
          )}
        </div>

        {panel && (
          <Sheet
            key={`${state.panel!.type}-${state.panel!.id ?? ""}`}
            title={panel[0]}
            onClose={() => open(null)}
          >
            {panel[1]}
          </Sheet>
        )}
      </div>
    </div>
  );
}
