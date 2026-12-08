// Mirrors the store and product pages in apps/catalog/src/pages.tsx.
import { useRef, useState } from "react";
import { ArrowLeft, MessageCircle, Phone, Search } from "lucide-react";
import { inCatalog, useDemo } from "./store";
import type { Product } from "./data";
import { grams, money } from "./format";
import { locale as pageLocale, tr, type Locale } from "../i18n";

const text = {
  az: {
    collection: "Kolleksiya",
    all: "Hamısı",
    placeholder: "Üzük, sırğa…",
    search: "Kolleksiyada axtar",
    weight: "Çəki",
    grams: "q",
    purity: "Əyar",
    more: "Daha çox göstər",
    contact: "Əlaqə",
    visit: "Mağazaya gəlin",
    inStore: "Mağazada baxmaq və almaq üçün əlaqə saxlayın.",
    address: "Ünvan",
    hours: "İş saatları",
    phone: "Telefon",
    call: "Zəng et",
    back: "Kolleksiyaya qayıt",
    ask: "WhatsApp-da yaz",
    message: "Salam! Bu məhsulla maraqlanıram:",
    noPhoto: "Şəkil yoxdur",
    empty: "Uyğun məhsul tapılmadı",
    closed: "Kataloq hazırda bağlıdır.",
  },
  en: {
    collection: "Collection",
    all: "All",
    placeholder: "Ring, earrings…",
    search: "Search the collection",
    weight: "Weight",
    grams: "g",
    purity: "Purity",
    more: "Show more",
    contact: "Contact",
    visit: "Visit the store",
    inStore: "Contact us to see and buy in store.",
    address: "Address",
    hours: "Opening hours",
    phone: "Phone",
    call: "Call",
    back: "Back to the collection",
    ask: "Message on WhatsApp",
    message: "Hello! I am interested in this item:",
    noPhoto: "No photo",
    empty: "Nothing found",
    closed: "The catalog is currently closed.",
  },
  ru: {
    collection: "Коллекция",
    all: "Все",
    placeholder: "Кольцо, серьги…",
    search: "Поиск по коллекции",
    weight: "Вес",
    grams: "г",
    purity: "Проба",
    more: "Показать ещё",
    contact: "Контакты",
    visit: "Приходите в магазин",
    inStore: "Свяжитесь с нами, чтобы посмотреть и купить.",
    address: "Адрес",
    hours: "Часы работы",
    phone: "Телефон",
    call: "Позвонить",
    back: "Назад к коллекции",
    ask: "Написать в WhatsApp",
    message: "Здравствуйте! Меня интересует это изделие:",
    noPhoto: "Нет фото",
    empty: "Ничего не найдено",
    closed: "Каталог сейчас закрыт.",
  },
};

const categoryNames: Record<string, [string, string]> = {
  Üzük: ["Ring", "Кольцо"],
  Sırğa: ["Earrings", "Серьги"],
  Boyunbağı: ["Necklace", "Ожерелье"],
  Qolbaq: ["Bracelet", "Браслет"],
  Zəncir: ["Chain", "Цепочка"],
  Kulon: ["Pendant", "Кулон"],
  Medalyon: ["Medallion", "Медальон"],
  "Ayaq bilərziyi": ["Anklet", "Анклет"],
};

const pageSize = 8;

export function CatalogPhone() {
  const { state } = useDemo();
  const { catalog } = state;
  const [chosen, setLocale] = useState<Locale | null>(null);
  const locale = chosen ?? pageLocale();
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(pageSize);
  const [openId, setOpenId] = useState("");
  const [asked, setAsked] = useState(false);
  const screen = useRef<HTMLDivElement>(null);
  const t = text[locale];

  const label = (name: string) =>
    locale === "az"
      ? name
      : (categoryNames[name]?.[locale === "en" ? 0 : 1] ?? name);
  const title = (p: Product) => p.title.trim() || label(p.category);
  const weight = (p: Product) =>
    `${grams(p.mg).replace(/ [^ ]+$/, "")} ${t.grams}`;
  const facts = (p: Product) =>
    [
      catalog.showWeight && weight(p),
      catalog.showPurity && `${t.purity} ${p.purity}`,
    ]
      .filter(Boolean)
      .join(" · ");
  const price = (p: Product) =>
    catalog.showPrice && p.fixedQ ? money(p.fixedQ) : "";

  const visible = state.products.filter((p) => inCatalog(state, p));
  const categories = [...new Set(visible.map((p) => p.category))];
  const active = categories.includes(category) ? category : "";
  const needle = query.trim().toLocaleLowerCase("az");
  const matches = visible.filter(
    (p) =>
      (!active || p.category === active) &&
      `${title(p)} ${label(p.category)}`
        .toLocaleLowerCase("az")
        .includes(needle),
  );
  const product = visible.find((p) => p.id === openId);

  function show(id: string) {
    setOpenId(id);
    setAsked(false);
    screen.current?.scrollTo(0, 0);
  }

  function photo(p: Product) {
    return (
      <span className="frame">
        {p.photo ? (
          <img src={p.photo} alt={title(p)} loading="lazy" decoding="async" />
        ) : (
          <span className="absolute inset-0 grid place-items-center p-3 text-center font-serif text-lg text-warm italic">
            {label(p.category)}
            <span className="sr-only">{t.noPhoto}</span>
          </span>
        )}
      </span>
    );
  }

  return (
    <div className="phone">
      <div className="phone-screen">
        <div className="phone-status" aria-hidden="true">
          <span>7:05</span>
          <span className="phone-island" />
          <span className="phone-battery" />
        </div>
        <div ref={screen} className="min-h-0 flex-1 overflow-y-auto">
          <div className="sticky top-0 z-10 flex h-14 items-center justify-between gap-2 border-b border-hairline/70 bg-ivory px-4">
            <button
              type="button"
              className="flex min-w-0 items-center gap-2"
              onClick={() => show("")}
            >
              {catalog.logo && (
                <img
                  src={catalog.logo}
                  alt=""
                  className="size-8 shrink-0 object-cover mix-blend-multiply"
                />
              )}
              <span className="truncate font-serif text-lg leading-none font-medium">
                {tr(catalog.name)}
              </span>
            </button>
            <div className="flex shrink-0">
              {(Object.keys(text) as Locale[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  aria-pressed={code === locale}
                  className="min-h-8 min-w-6 text-[0.625rem] tracking-widest text-warm uppercase aria-pressed:text-ink aria-pressed:underline aria-pressed:decoration-bronze aria-pressed:underline-offset-4"
                  onClick={() => setLocale(code)}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          {!catalog.enabled ? (
            <p className="p-8 text-center text-sm">{t.closed}</p>
          ) : product ? (
            <div className="grid gap-4 p-4">
              <button
                type="button"
                className="flex min-h-8 items-center gap-2 text-[0.6875rem] tracking-[0.16em] uppercase"
                onClick={() => show("")}
              >
                <ArrowLeft size={14} /> {t.back}
              </button>
              {photo(product)}
              <p className="font-serif text-3xl leading-none">
                {title(product)}
              </p>
              {price(product) && (
                <p className="text-lg tabular-nums">{price(product)}</p>
              )}
              <dl className="grid grid-cols-2 border-y border-hairline">
                {catalog.showWeight && (
                  <div className="py-3">
                    <dt className="catalog-eyebrow">{t.weight}</dt>
                    <dd className="font-serif text-2xl">{weight(product)}</dd>
                  </div>
                )}
                {catalog.showPurity && (
                  <div className="py-3">
                    <dt className="catalog-eyebrow">{t.purity}</dt>
                    <dd className="font-serif text-2xl">{product.purity}</dd>
                  </div>
                )}
              </dl>
              <button
                type="button"
                className="catalog-btn bg-ink text-ivory"
                onClick={() => setAsked(true)}
              >
                <MessageCircle size={15} /> {t.ask}
              </button>
              <p
                role="status"
                className={
                  asked
                    ? "justify-self-end rounded-lg rounded-br-none bg-chat p-2 text-xs"
                    : "sr-only"
                }
              >
                {asked && `${t.message} ${title(product)}`}
              </p>
            </div>
          ) : (
            <>
              <div className="px-4 pt-7 pb-3">
                <p className="catalog-eyebrow">{t.collection}</p>
                <p className="mt-2 font-serif text-4xl leading-none font-light">
                  {tr(catalog.name)}
                </p>
                <p className="mt-3 flex items-center gap-2 text-xs text-warm">
                  <span className="h-px w-5 shrink-0 bg-bronze" />
                  {tr(catalog.address)}
                </p>
              </div>
              <div className="sticky top-14 z-10 border-b border-hairline/70 bg-ivory px-4">
                <div className="flex gap-4 overflow-x-auto">
                  {["", ...categories].map((name) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={active === name}
                      className="min-h-10 shrink-0 border-b border-transparent text-xs tracking-[0.08em] text-warm aria-pressed:border-bronze aria-pressed:text-ink"
                      onClick={() => {
                        setCategory(name);
                        setLimit(pageSize);
                      }}
                    >
                      {name ? label(name) : t.all}
                    </button>
                  ))}
                </div>
                <label className="mb-2 flex items-center gap-2 border-b border-hairline">
                  <span className="sr-only">{t.search}</span>
                  <input
                    type="search"
                    className="min-h-9 min-w-0 flex-1 bg-transparent text-sm"
                    placeholder={t.placeholder}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                  <Search size={15} aria-hidden="true" />
                </label>
              </div>
              <p className="px-4 pt-6 pb-4 font-serif text-2xl">
                {t.collection}
              </p>
              <ul className="grid grid-cols-2 gap-x-2.5 gap-y-6 px-4">
                {matches.slice(0, limit).map((p) => (
                  <li key={p.id} className="min-w-0">
                    <button
                      type="button"
                      className="grid w-full gap-1.5 text-left"
                      onClick={() => show(p.id)}
                    >
                      {photo(p)}
                      <span className="mt-1 truncate font-serif text-base leading-tight">
                        {title(p)}
                      </span>
                      <span className="text-[0.625rem] tracking-[0.04em] text-warm tabular-nums">
                        {facts(p)}
                      </span>
                      {price(p) && (
                        <span className="text-xs font-medium tabular-nums">
                          {price(p)}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
              {!matches.length && (
                <p className="p-8 text-center text-sm">{t.empty}</p>
              )}
              {matches.length > limit && (
                <div className="flex justify-center pt-8">
                  <button
                    type="button"
                    className="catalog-btn px-6 ring-1 ring-ink ring-inset"
                    onClick={() => setLimit(limit + pageSize)}
                  >
                    {t.more}
                  </button>
                </div>
              )}
              <div className="mt-10 grid gap-4 border-t border-hairline bg-cream/60 px-4 py-8">
                <p className="catalog-eyebrow">{t.contact}</p>
                <p className="font-serif text-3xl leading-none">{t.visit}</p>
                <p className="text-xs text-warm">{t.inStore}</p>
                {[
                  [t.address, tr(catalog.address)],
                  [t.hours, tr(catalog.hours)],
                  [t.phone, catalog.phone],
                ].map(
                  ([name, value]) =>
                    value && (
                      <div key={name} className="border-t border-hairline pt-3">
                        <p className="catalog-eyebrow">{name}</p>
                        <p className="mt-1 text-sm">{value}</p>
                      </div>
                    ),
                )}
                {/* Sample store: these two are shown, not clickable. */}
                <div className="flex flex-wrap gap-2">
                  <span className="catalog-btn bg-ink px-4 text-ivory">
                    <MessageCircle size={14} /> WhatsApp
                  </span>
                  <span className="catalog-btn px-4 ring-1 ring-ink ring-inset">
                    <Phone size={14} /> {t.call}
                  </span>
                </div>
              </div>
              <p className="border-t border-hairline px-4 py-5 text-[0.625rem] tracking-[0.14em] text-warm uppercase">
                © 2026 {tr(catalog.name)}
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
