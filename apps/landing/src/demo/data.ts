import type { RoundDirection } from "./format";

export type Status = "stock" | "sold" | "repair";

export interface Product {
  id: string;
  code: string;
  name: string;
  category: string;
  purity: number;
  mg: number;
  costQ: number;
  fixedQ?: number;
  status: Status;
  visible: boolean;
  title: string;
  /** Bundled sample photo, or a local preview that never leaves the browser. */
  photo?: string;
  stone?: string;
  repairs: { who: string; note: string; opened: string; closed?: string }[];
}

export interface Payment {
  date: string;
  aznQ: number;
  label: string;
  method?: string;
  /** The tendered amount when it was not in AZN. */
  original?: string;
}

export interface TradeIn {
  purity: number;
  mg: number;
  acceptedQ: number;
  overridden?: boolean;
}

export interface Sale {
  id: string;
  date: string;
  lines: { productId: string; amountQ: number; returned?: boolean }[];
  tradeQ: number;
  trades?: TradeIn[];
  setName?: string;
  customerId?: string;
  payments: Payment[];
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  note: string;
}

export interface Supplier {
  id: string;
  name: string;
  person: string;
  phone: string;
  active: boolean;
}

export interface Purchase {
  id: string;
  supplierId: string;
  date: string;
  productIds: string[];
  totalQ: number;
  payments: { date: string; amountQ: number; method: string }[];
}

const retailRates: Record<number, number> = {
  375: 100_5800,
  585: 156_9083,
  750: 201_1600,
  916: 245_6900,
  999: 267_9500,
};

const scrapRates: Record<number, number> = {
  375: 70_5000,
  585: 110_0000,
  750: 141_0000,
  916: 172_2000,
  999: 188_0000,
};

export const fxRates: Record<string, number> = {
  AZN: 10_000,
  USD: 17_000,
  EUR: 18_465,
  TRY: 333,
};

const files = import.meta.glob("../assets/jewelry/*.webp", {
  eager: true,
  import: "default",
}) as Record<string, string>;

const photo = (n: string) => files[`../assets/jewelry/j${n}.webp`];

/** Preselected in the "add product" form. */
export const newProductPhoto = photo("25");

const photos: Record<string, string> = {
  "MS-2001": "29",
  "MS-2002": "45",
  "MS-2003": "08",
  "MS-2004": "36",
  "MS-1002": "14",
  "MS-1003": "35",
  "MS-3001": "31",
  "MS-3002": "23",
  "MS-3003": "17",
  "MS-3004": "03",
  "MS-1001": "38",
  "0002": "21",
  "0001": "39",
  "0003": "48",
};

function product(
  code: string,
  name: string,
  category: string,
  purity: number,
  mg: number,
  costQ: number,
  extra: Partial<Product> = {},
): Product {
  return {
    id: code,
    code,
    name,
    category,
    photo: photos[code] && photo(photos[code]),
    purity,
    mg,
    costQ,
    status: "stock",
    visible: true,
    title: "",
    repairs: [],
    ...extra,
  };
}

export function seed() {
  return {
    products: [
      product("MS-2001", "Klassik üzük", "Üzük", 585, 1920, 26112),
      product("MS-2002", "Solitaire üzük", "Üzük", 585, 2460, 33456),
      product("MS-2003", "Zolaq üzük", "Üzük", 585, 5990, 81464, {
        fixedQ: 94500,
      }),
      product("MS-2004", "Çiçək üzük", "Üzük", 585, 1950, 26520, {
        fixedQ: 31000,
      }),
      product("MS-1002", "Günəş medalyon", "Medalyon", 585, 3000, 48000),
      product("MS-1003", "Zərif boyunbağı", "Boyunbağı", 750, 2000, 40000, {
        fixedQ: 45000,
      }),
      product("MS-3001", "Damla sırğa", "Sırğa", 585, 3140, 42704, {
        fixedQ: 51000,
      }),
      product("MS-3002", "Hörmə qolbaq", "Qolbaq", 750, 8420, 151560),
      product("MS-3003", "İnci boyunbağı", "Boyunbağı", 585, 6310, 85816),
      product("MS-3004", "Halqa sırğa", "Sırğa", 750, 4050, 72900),
      product("MS-5001", "Mirvari kulon", "Kulon", 585, 2260, 30736, {
        photo: photo("02"),
      }),
      product("MS-5002", "Haləli üzük", "Üzük", 585, 2840, 38624, {
        photo: photo("47"),
      }),
      product(
        "MS-5003",
        "Brilyant sıralı boyunbağı",
        "Boyunbağı",
        585,
        11490,
        156264,
        {
          photo: photo("28"),
        },
      ),
      product("MS-5004", "Ulduz kulon", "Kulon", 585, 2160, 29376, {
        photo: photo("33"),
      }),
      product("MS-5005", "Şir medalyon", "Medalyon", 999, 3790, 87928, {
        photo: photo("30"),
      }),
      product("MS-5006", "Burma qolbaq", "Qolbaq", 585, 11000, 149600, {
        photo: photo("24"),
      }),
      product("MS-5007", "Hörmə zəncir", "Zəncir", 585, 5830, 79288, {
        photo: photo("07"),
      }),
      product("MS-5008", "Daşlı halqa", "Üzük", 585, 3400, 46240, {
        photo: photo("09"),
      }),
      product("MS-5009", "Yaqut sırğa", "Sırğa", 585, 4500, 61200, {
        photo: photo("41"),
      }),
      product("MS-5010", "Nazik zəncir", "Zəncir", 585, 17970, 244392, {
        photo: photo("44"),
      }),
      product(
        "MS-5011",
        "Zərif ayaq bilərziyi",
        "Ayaq bilərziyi",
        750,
        5580,
        100440,
        {
          photo: photo("19"),
        },
      ),
      product("MS-1001", "Yarpaq sırğa", "Sırğa", 750, 3000, 45000, {
        status: "sold",
      }),
      product("0002", "İncə qolbaq", "Qolbaq", 585, 3780, 51408, {
        status: "sold",
      }),
      product("0001", "Zərif halqa üzük", "Üzük", 585, 3260, 44336, {
        status: "sold",
      }),
      product("0003", "Bulud sırğa", "Sırğa", 585, 2410, 32776, {
        status: "sold",
      }),
    ],
    sales: [
      {
        id: "s4",
        date: "29.11.2026 21:07",
        lines: [{ productId: "MS-1001", amountQ: 67671 }],
        tradeQ: 0,
        customerId: "c1",
        payments: [
          {
            date: "29.11.2026 21:07",
            aznQ: 50000,
            label: "Satış ödənişi",
            method: "Nağd",
          },
        ],
      },
      {
        id: "s3",
        date: "25.11.2026 19:05",
        lines: [{ productId: "0002", amountQ: 54311 }],
        tradeQ: 0,
        payments: [
          {
            date: "25.11.2026 19:05",
            aznQ: 54311,
            label: "Satış ödənişi",
            method: "Nağd",
          },
        ],
      },
      {
        id: "s2",
        date: "24.11.2026 18:12",
        lines: [{ productId: "0001", amountQ: 51185 }],
        tradeQ: 21271,
        trades: [{ purity: 585, mg: 1934, acceptedQ: 21271, overridden: true }],
        customerId: "c1",
        payments: [
          {
            date: "24.11.2026 18:12",
            aznQ: 29914,
            label: "Satış ödənişi",
            method: "Kart",
          },
        ],
      },
      {
        id: "s1",
        date: "24.11.2026 17:14",
        lines: [{ productId: "0003", amountQ: 37737 }],
        tradeQ: 0,
        payments: [
          {
            date: "24.11.2026 17:14",
            aznQ: 37737,
            label: "Satış ödənişi",
            method: "Nağd",
          },
        ],
      },
    ] as Sale[],
    customers: [
      { id: "c1", name: "Nigar Məmmədova", phone: "050 000 00 01", note: "" },
    ] as Customer[],
    suppliers: [
      {
        id: "v1",
        name: "Parıltı Gold",
        person: "Əhməd",
        phone: "050 000 00 02",
        active: true,
      },
      {
        id: "v2",
        name: "Ləl Gold",
        person: "Tural",
        phone: "050 000 00 03",
        active: true,
      },
    ] as Supplier[],
    purchases: [
      {
        id: "p2",
        supplierId: "v2",
        date: "25.11.2026",
        productIds: ["MS-3001", "MS-3003"],
        totalQ: 128520,
        payments: [],
      },
      {
        id: "p1",
        supplierId: "v2",
        date: "24.11.2026",
        productIds: ["MS-2001", "MS-2002"],
        totalQ: 59568,
        payments: [{ date: "24.11.2026", amountQ: 38000, method: "Nağd" }],
      },
    ] as Purchase[],
    sets: [
      {
        id: "k1",
        name: "Gündəlik dəst",
        productIds: ["MS-1001", "MS-1002", "MS-1003"],
      },
      {
        id: "k2",
        name: "Toy komplekti",
        productIds: ["MS-3001", "MS-3002", "MS-3003"],
      },
    ],
    settings: {
      saleCurrencies: ["AZN", "USD", "EUR"],
      retailRates: { ...retailRates },
      scrapRates: { ...scrapRates },
      roundStep: 1,
      roundDirection: "up" as RoundDirection,
      staffSeesCost: true,
      purities: [
        { value: 375, active: false },
        { value: 585, active: true },
        { value: 750, active: true },
        { value: 916, active: false },
        { value: 999, active: true },
      ],
      categories: [
        "Üzük",
        "Sırğa",
        "Boyunbağı",
        "Qolbaq",
        "Zəncir",
        "Kulon",
        "Medalyon",
        "Ayaq bilərziyi",
      ].map((name) => ({ name, active: true })),
    },
    catalog: {
      logo: photo("02"),
      enabled: true,
      name: "Aurum Zərgərlik",
      address: "Nizami küçəsi 00, Bakı",
      phone: "+994 50 000 00 00",
      hours: "B.e.–Ş. 10:00–20:00",
      showPrice: false,
      showWeight: true,
      showPurity: true,
    },
    team: [{ email: "satici@aurum.example", status: "Aktiv" }],
  };
}

export type Data = ReturnType<typeof seed>;
