import { createContext, useContext, useState, type ReactNode } from "react";
import { seed, type Data, type Product, type Sale } from "./data";
import { money } from "./format";

export type Page =
  "panel" | "products" | "sales" | "customers" | "suppliers" | "settings";

export interface Panel {
  type:
    | "product"
    | "addProduct"
    | "editProduct"
    | "editCustomer"
    | "editSupplier"
    | "sell"
    | "pickSet"
    | "sale"
    | "set"
    | "addSet"
    | "customer"
    | "addCustomer"
    | "supplier"
    | "addSupplier"
    | "purchase"
    | "addPurchase";
  id?: string;
  ids?: string[];
}

export interface State extends Data {
  page: Page;
  panel: Panel | null;
  owner: boolean;
  dark: boolean;
  notice: string;
}

const initial = (): State => ({
  ...seed(),
  page: "panel",
  panel: null,
  owner: true,
  dark: false,
  notice: "",
});

interface Demo {
  state: State;
  /** Applies a change to a copy of the demo data. */
  update: (change: (draft: State) => void, notice?: string) => void;
  go: (page: Page, panel?: Panel) => void;
  open: (panel: Panel | null) => void;
  reset: () => void;
}

const Context = createContext<Demo | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initial);
  const update: Demo["update"] = (change, notice = "") =>
    setState((current) => {
      const draft = structuredClone(current);
      draft.notice = notice;
      change(draft);
      return draft;
    });
  const demo: Demo = {
    state,
    update,
    go: (page, panel) =>
      update((draft) => {
        draft.page = page;
        draft.panel = panel ?? null;
      }),
    open: (panel) => update((draft) => void (draft.panel = panel)),
    reset: () => setState(initial()),
  };
  return <Context.Provider value={demo}>{children}</Context.Provider>;
}

export function useDemo() {
  return useContext(Context)!;
}

// ---------- derived values ----------

/** Net of returned lines; the original lines stay on the sale. */
export const saleTotal = (sale: Sale) =>
  sale.lines.reduce((sum, line) => sum + (line.returned ? 0 : line.amountQ), 0);

export const isReturned = (sale: Sale) =>
  sale.lines.every((line) => line.returned);

export const salePaid = (sale: Sale) =>
  sale.payments.reduce((sum, payment) => sum + payment.aznQ, 0);

export const saleDebt = (sale: Sale) =>
  Math.max(0, saleTotal(sale) - sale.tradeQ - salePaid(sale));

export const byId = <T extends { id: string }>(list: T[], id?: string) =>
  list.find((item) => item.id === id);

export const inCatalog = (state: State, product: Product) =>
  state.catalog.enabled && product.visible && product.status === "stock";

export const debtText = (qepik: number) => (qepik ? money(qepik) : "—");
