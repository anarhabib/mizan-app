import type { ReactNode } from "react";
import {
  categoryLabel,
  type PublicProduct,
  type PublicProductPage,
  type PublicStore,
} from "@mizan/contracts";
import { locales, type Locale, type Translate } from "./i18n";
import { formatMoney, formatPhone, formatWeight, productTitle } from "./format";

export interface PageContext {
  locale: Locale;
  t: Translate;
  origin: string;
  assets: { css: string[]; js?: string };
}

export interface Head {
  title: string;
  description: string;
  canonical: string;
  image?: string;
  indexable: boolean;
  /** The store logo; no Misqal artwork is used as a fallback. */
  icon?: string;
  alternates?: Record<Locale, string>;
}

// ---------- links ----------

export function storeHref(
  slug: string,
  locale: Locale,
  params: { category?: string; q?: string; cursor?: string } = {},
) {
  const search = new URLSearchParams();
  if (params.category) search.set("category", params.category);
  if (params.q) search.set("q", params.q);
  if (params.cursor) search.set("cursor", params.cursor);
  if (locale !== "az") search.set("lang", locale);
  return `/${slug}${search.size ? `?${search}` : ""}`;
}

export function productHref(slug: string, publicId: string, locale: Locale) {
  return `/${slug}/p/${publicId}${locale === "az" ? "" : `?lang=${locale}`}`;
}

function productImage(slug: string, product: PublicProduct, size: number) {
  return `/${slug}/media/p/${product.publicId}/${size}?v=${product.image}`;
}

function storeImage(
  slug: string,
  kind: "logo" | "cover",
  version: string,
  size: number,
) {
  return `/${slug}/media/${kind}/${size}?v=${version}`;
}

export function whatsappHref(number: string, text: string) {
  return `https://wa.me/${number.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`;
}

// ---------- document ----------

export function Document({
  context,
  head,
  children,
}: {
  context: PageContext;
  head: Head;
  children: ReactNode;
}) {
  const { locale } = context;
  return (
    <html lang={locale}>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <title>{head.title}</title>
        <meta name="description" content={head.description} />
        <meta
          name="robots"
          content={head.indexable ? "index, follow" : "noindex, follow"}
        />
        <meta name="theme-color" content="#f8f5ef" />
        <meta name="color-scheme" content="light" />
        <link rel="icon" href={head.icon ?? "data:,"} />
        <link rel="canonical" href={head.canonical} />
        {head.alternates &&
          locales.map((code) => (
            <link
              key={code}
              rel="alternate"
              hrefLang={code}
              href={head.alternates![code]}
            />
          ))}
        <meta property="og:type" content="website" />
        <meta property="og:title" content={head.title} />
        <meta property="og:description" content={head.description} />
        <meta property="og:url" content={head.canonical} />
        <meta
          property="og:locale"
          content={{ az: "az_AZ", en: "en_US", ru: "ru_RU" }[locale]}
        />
        {head.image && <meta property="og:image" content={head.image} />}
        <meta
          name="twitter:card"
          content={head.image ? "summary_large_image" : "summary"}
        />
        {context.assets.css.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
        {context.assets.js && <script type="module" src={context.assets.js} />}
      </head>
      <body className="bg-ivory text-ink">{children}</body>
    </html>
  );
}

// ---------- chrome ----------

function LanguageLinks({
  locale,
  hrefFor,
  t,
}: {
  locale: Locale;
  hrefFor: (locale: Locale) => string;
  t: Translate;
}) {
  return (
    <nav aria-label={t("language")} className="flex items-center">
      {locales.map((code) => (
        <a
          key={code}
          href={hrefFor(code)}
          hrefLang={code}
          lang={code}
          aria-current={code === locale ? "true" : undefined}
          className="inline-flex min-h-11 min-w-9 items-center justify-center text-xs tracking-[0.14em] uppercase text-muted transition-colors hover:text-ink aria-[current=true]:text-ink aria-[current=true]:underline aria-[current=true]:decoration-bronze aria-[current=true]:underline-offset-4"
        >
          {code}
        </a>
      ))}
    </nav>
  );
}

function StoreMark({ store, locale }: { store: PublicStore; locale: Locale }) {
  return (
    <a
      href={storeHref(store.slug, locale)}
      className="flex min-h-11 min-w-0 items-center gap-3"
    >
      {store.logo && (
        <img
          src={storeImage(store.slug, "logo", store.logo, 480)}
          alt=""
          width={40}
          height={40}
          className="size-10 shrink-0 object-contain mix-blend-multiply"
        />
      )}
      <span className="truncate font-serif text-[1.375rem] leading-none font-medium tracking-[0.01em] sm:text-2xl">
        {store.name}
      </span>
    </a>
  );
}

function Header({
  store,
  context,
  hrefFor,
}: {
  store: PublicStore;
  context: PageContext;
  hrefFor: (locale: Locale) => string;
}) {
  const { t, locale } = context;
  const contactable = store.phone || store.whatsapp || store.address;
  return (
    <header className="sticky top-0 z-20 border-b border-hairline/70 bg-ivory/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm supports-[backdrop-filter]:bg-ivory/85">
      <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
        <StoreMark store={store} locale={locale} />
        <div className="flex shrink-0 items-center gap-3 sm:gap-6">
          <LanguageLinks locale={locale} hrefFor={hrefFor} t={t} />
          {contactable && (
            <a
              href="#contact"
              className="hidden min-h-11 items-center text-xs tracking-[0.18em] uppercase underline decoration-hairline underline-offset-[6px] transition-colors hover:decoration-ink sm:inline-flex"
            >
              {t("contact")}
            </a>
          )}
        </div>
      </div>
    </header>
  );
}

function Contact({
  store,
  t,
  message,
}: {
  store: PublicStore;
  t: Translate;
  message: string;
}) {
  if (
    !store.phone &&
    !store.whatsapp &&
    !store.address &&
    !store.openingHours &&
    !store.instagramUrl
  )
    return null;
  return (
    <section
      id="contact"
      aria-labelledby="contact-title"
      className="border-t border-hairline bg-cream/60"
    >
      <div className="mx-auto grid max-w-[90rem] gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:px-12 lg:py-24">
        <div>
          <p className="eyebrow">{t("contact")}</p>
          <h2
            id="contact-title"
            className="mt-4 font-serif text-4xl leading-[1.05] font-normal text-balance sm:text-5xl"
          >
            {t("visit")}
          </h2>
          <p className="mt-5 max-w-sm text-muted">{t("inStore")}</p>
        </div>
        <div className="grid gap-8 sm:grid-cols-2">
          {store.address && (
            <Fact label={t("address")}>
              <p className="text-pretty">{store.address}</p>
              {store.mapUrl && (
                <ExternalLink href={store.mapUrl} t={t}>
                  {t("directions")}
                </ExternalLink>
              )}
            </Fact>
          )}
          {store.openingHours && (
            <Fact label={t("hours")}>
              <p className="whitespace-pre-line">{store.openingHours}</p>
            </Fact>
          )}
          {store.phone && (
            <Fact label={t("phone")}>
              <a
                href={`tel:${store.phone}`}
                className="inline-flex min-h-11 items-center tabular-nums underline decoration-hairline underline-offset-4 hover:decoration-ink"
              >
                {formatPhone(store.phone)}
              </a>
            </Fact>
          )}
          {store.instagramUrl && (
            <Fact label={t("instagram")}>
              <ExternalLink href={store.instagramUrl} t={t}>
                {instagramHandle(store.instagramUrl)}
              </ExternalLink>
            </Fact>
          )}
          {(store.whatsapp || store.phone) && (
            <div className="flex flex-wrap gap-3 sm:col-span-2">
              {store.whatsapp && (
                <a
                  className="btn btn-solid"
                  href={whatsappHref(store.whatsapp, message)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <WhatsappIcon />
                  {t("whatsapp")}
                  <span className="sr-only">({t("opensNewTab")})</span>
                </a>
              )}
              {store.phone && (
                <a className="btn btn-line" href={`tel:${store.phone}`}>
                  <PhoneIcon />
                  {t("call")}
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function instagramHandle(url: string) {
  const path = URL.parse(url)?.pathname.split("/").filter(Boolean)[0];
  return path ? `@${path}` : url;
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-2 border-t border-hairline pt-4">
      <p className="eyebrow">{label}</p>
      <div className="grid justify-items-start gap-1">{children}</div>
    </div>
  );
}

function ExternalLink({
  href,
  t,
  children,
}: {
  href: string;
  t: Translate;
  children: ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center underline decoration-hairline underline-offset-4 hover:decoration-ink"
    >
      {children}
      <span className="sr-only"> ({t("opensNewTab")})</span>
    </a>
  );
}

function Footer({ store }: { store: PublicStore }) {
  return (
    <footer className="border-t border-hairline">
      <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-4 px-5 pt-8 pb-[calc(2rem+env(safe-area-inset-bottom))] text-xs tracking-[0.14em] text-muted uppercase sm:px-8 lg:px-12">
        <span>
          © {new Date().getFullYear()} {store.name}
        </span>
      </div>
    </footer>
  );
}

// ---------- product pieces ----------

function Facts({
  product,
  context,
  size = "sm",
}: {
  product: PublicProduct;
  context: PageContext;
  size?: "sm" | "lg";
}) {
  const { t, locale } = context;
  const items = [
    product.weight && {
      key: "weight",
      label: t("weight"),
      value: formatWeight(product.weight, locale, t),
    },
    product.purity !== undefined && {
      key: "purity",
      label: t("purity"),
      value: String(product.purity),
    },
  ].filter(Boolean) as { key: string; label: string; value: string }[];
  if (!items.length) return null;
  if (size === "sm")
    return (
      <p className="text-[0.8125rem] tracking-[0.04em] text-muted tabular-nums">
        {items.map((item, index) => (
          <span key={item.key}>
            {index > 0 && (
              <span aria-hidden="true" className="mx-2 text-hairline">
                ·
              </span>
            )}
            {item.key === "purity" ? (
              `${item.label} ${item.value}`
            ) : (
              <>
                <span className="sr-only">{item.label}: </span>
                {item.value}
              </>
            )}
          </span>
        ))}
      </p>
    );
  return (
    <dl className="grid grid-cols-2 border-y border-hairline">
      {items.map((item, index) => (
        <div
          key={item.key}
          className={`grid gap-1 py-5 ${index > 0 ? "border-l border-hairline pl-5" : ""}`}
        >
          <dt className="eyebrow">{item.label}</dt>
          <dd className="font-serif text-3xl tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ProductImage({
  slug,
  product,
  context,
  sizes,
  eager,
  transition,
}: {
  slug: string;
  product: PublicProduct;
  context: PageContext;
  sizes: string;
  eager?: boolean;
  transition?: boolean;
}) {
  const label = categoryLabel(product.category, context.locale);
  return (
    <div
      className="frame"
      style={
        transition ? { viewTransitionName: `p-${product.publicId}` } : undefined
      }
    >
      <span
        aria-hidden="true"
        className="frame-label absolute inset-0 grid place-items-center p-6 text-center font-serif text-xl text-muted/70 italic"
      >
        {label}
      </span>
      {product.image ? (
        <img
          src={productImage(slug, product, 960)}
          srcSet={[480, 960, 1600]
            .map((size) => `${productImage(slug, product, size)} ${size}w`)
            .join(", ")}
          sizes={sizes}
          width={800}
          height={1000}
          alt={productTitle(product, context.locale)}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
          decoding="async"
          data-photo=""
        />
      ) : (
        <span className="sr-only">{context.t("noPhoto")}</span>
      )}
    </div>
  );
}

export function ProductTile({
  slug,
  product,
  context,
  eager,
}: {
  slug: string;
  product: PublicProduct;
  context: PageContext;
  eager?: boolean;
}) {
  const { locale } = context;
  const title = productTitle(product, locale);
  return (
    <li>
      <a
        href={productHref(slug, product.publicId, locale)}
        className="tile group grid gap-3 outline-offset-4"
      >
        <ProductImage
          slug={slug}
          product={product}
          context={context}
          sizes="(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 46vw"
          eager={eager}
          transition
        />
        <div className="grid gap-1 px-0.5">
          {product.title && (
            <p className="eyebrow !text-[0.625rem]">
              {categoryLabel(product.category, locale)}
            </p>
          )}
          <h3 className="tile-title font-serif text-lg leading-snug text-balance sm:text-xl">
            {title}
          </h3>
          <Facts product={product} context={context} />
          {product.price && (
            <p className="text-sm font-medium tabular-nums">
              <span className="sr-only">{context.t("price")}: </span>
              {formatMoney(product.price, locale)}
            </p>
          )}
        </div>
      </a>
    </li>
  );
}

// ---------- store page ----------

export interface StoreView {
  store: PublicStore;
  page: PublicProductPage;
  category?: string;
  q?: string;
  /** Present when this page continues an earlier one. */
  cursor?: string;
}

export function StorePage({
  view,
  context,
}: {
  view: StoreView;
  context: PageContext;
}) {
  const { store, page, category, q } = view;
  const { t, locale } = context;
  const filtering = Boolean(category || q);
  const activeCategory = store.categories.find(({ id }) => id === category);
  const heading = q
    ? t("resultsFor", { q })
    : activeCategory
      ? categoryLabel(activeCategory, locale)
      : t("collection");
  return (
    <>
      <a
        href="#collection"
        className="sr-only z-50 bg-ink px-4 py-3 text-ivory focus:not-sr-only focus:fixed focus:top-2 focus:left-2"
      >
        {t("skip")}
      </a>
      <Header
        store={store}
        context={context}
        hrefFor={(code) =>
          storeHref(store.slug, code, { category, q, cursor: view.cursor })
        }
      />
      <main>
        {!filtering && !view.cursor && (
          <Intro store={store} context={context} />
        )}
        <section
          id="collection"
          aria-labelledby="collection-title"
          className="mx-auto max-w-[90rem] px-5 pb-20 sm:px-8 lg:px-12"
        >
          <div className="sticky top-[calc(4rem+env(safe-area-inset-top))] z-10 -mx-5 border-b border-hairline/70 bg-ivory/95 px-5 backdrop-blur-sm sm:-mx-8 sm:px-8 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:px-0 lg:backdrop-blur-none">
            <div className="flex flex-col gap-1 py-2 lg:flex-row lg:items-center lg:justify-between lg:gap-10 lg:border-b lg:border-hairline lg:py-4">
              {store.categories.length > 1 && (
                <nav aria-label={t("categories")} className="min-w-0">
                  <ul className="scroll-row -mx-1 flex gap-5 overflow-x-auto px-1 sm:gap-7">
                    <li>
                      <a
                        className="chip"
                        href={storeHref(store.slug, locale, { q })}
                        aria-current={!category ? "page" : undefined}
                      >
                        {t("all")}
                      </a>
                    </li>
                    {store.categories.map((entry) => (
                      <li key={entry.id}>
                        <a
                          className="chip"
                          href={storeHref(store.slug, locale, {
                            category: entry.id,
                            q,
                          })}
                          aria-current={
                            category === entry.id ? "page" : undefined
                          }
                        >
                          {categoryLabel(entry, locale)}
                        </a>
                      </li>
                    ))}
                  </ul>
                </nav>
              )}
              <SearchForm view={view} context={context} />
            </div>
          </div>
          <div className="flex items-baseline justify-between gap-4 pt-10 pb-6 sm:pt-14">
            <h2
              id="collection-title"
              className="font-serif text-3xl leading-tight font-normal text-balance sm:text-4xl"
            >
              {heading}
            </h2>
            {filtering && (
              <a
                href={storeHref(store.slug, locale)}
                className="inline-flex min-h-11 shrink-0 items-center text-xs tracking-[0.16em] uppercase underline decoration-hairline underline-offset-[6px] hover:decoration-ink"
              >
                {q ? t("clearSearch") : t("showAll")}
              </a>
            )}
          </div>
          {page.items.length === 0 ? (
            <EmptyCollection
              store={store}
              context={context}
              filtering={filtering}
            />
          ) : (
            <>
              <ul
                data-grid=""
                className="enter-late grid grid-cols-2 gap-x-3 gap-y-10 sm:gap-x-6 md:grid-cols-3 md:gap-y-14 xl:grid-cols-4 xl:gap-x-8"
              >
                {page.items.map((product, index) => (
                  <ProductTile
                    key={product.publicId}
                    slug={store.slug}
                    product={product}
                    context={context}
                    eager={index < 4}
                  />
                ))}
              </ul>
              {page.nextCursor && (
                <div className="mt-16 flex justify-center">
                  <a
                    data-more=""
                    className="btn btn-line min-w-56"
                    href={storeHref(store.slug, locale, {
                      category,
                      q,
                      cursor: page.nextCursor,
                    })}
                  >
                    {t("loadMore")}
                  </a>
                </div>
              )}
            </>
          )}
        </section>
        <Contact store={store} t={t} message={t("whatsappStore")} />
      </main>
      <Footer store={store} />
    </>
  );
}

function Intro({
  store,
  context,
}: {
  store: PublicStore;
  context: PageContext;
}) {
  const { t } = context;
  if (store.cover)
    return (
      <section aria-labelledby="store-title" className="enter">
        <div className="relative mx-auto max-w-[90rem] sm:px-8 lg:px-12 lg:pt-8">
          <div className="relative aspect-[4/5] overflow-hidden bg-cream sm:aspect-[16/9] lg:aspect-[21/9]">
            <img
              src={storeImage(store.slug, "cover", store.cover, 1600)}
              srcSet={[960, 1600]
                .map(
                  (size) =>
                    `${storeImage(store.slug, "cover", store.cover!, size)} ${size}w`,
                )
                .join(", ")}
              sizes="100vw"
              alt=""
              width={1600}
              height={900}
              fetchPriority="high"
              className="absolute inset-0 size-full object-cover"
            />
          </div>
        </div>
        <div className="mx-auto grid max-w-[90rem] gap-5 px-5 pt-10 pb-6 sm:px-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16 lg:px-12 lg:pt-14">
          <h1
            id="store-title"
            className="font-serif text-5xl leading-[0.95] font-light tracking-[-0.01em] text-balance sm:text-7xl lg:text-8xl"
          >
            {store.name}
          </h1>
          {store.description && (
            <p className="max-w-md text-pretty text-muted lg:pb-3">
              {store.description}
            </p>
          )}
        </div>
      </section>
    );
  return (
    <section
      aria-labelledby="store-title"
      className="enter mx-auto grid max-w-[90rem] gap-5 px-5 pt-14 pb-4 sm:px-8 sm:pt-20 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16 lg:px-12 lg:pt-28"
    >
      <div>
        <p className="eyebrow">{t("collection")}</p>
        <h1
          id="store-title"
          className="mt-5 font-serif text-[3.25rem] leading-[0.95] font-light tracking-[-0.01em] text-balance sm:text-7xl lg:text-8xl"
        >
          {store.name}
        </h1>
      </div>
      {(store.description || store.address) && (
        <div className="grid max-w-md gap-3 lg:pb-3">
          {store.description && (
            <p className="text-pretty text-muted">{store.description}</p>
          )}
          {store.address && (
            <p className="text-sm tracking-[0.04em] text-muted">
              <span
                aria-hidden="true"
                className="mr-3 inline-block h-px w-6 translate-y-[-0.25em] bg-bronze align-middle"
              />
              {store.address}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function SearchForm({
  view,
  context,
}: {
  view: StoreView;
  context: PageContext;
}) {
  const { t, locale } = context;
  return (
    <form
      role="search"
      action={`/${view.store.slug}`}
      method="get"
      className="flex min-w-0 items-center border-b border-hairline focus-within:border-ink lg:w-72 lg:shrink-0"
    >
      <label htmlFor="q" className="sr-only">
        {t("searchLabel")}
      </label>
      <input
        id="q"
        name="q"
        type="search"
        defaultValue={view.q}
        maxLength={60}
        autoComplete="off"
        enterKeyHint="search"
        placeholder={t("searchPlaceholder")}
        className="min-h-11 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted/80 [&::-webkit-search-cancel-button]:hidden"
      />
      {view.category && (
        <input type="hidden" name="category" value={view.category} />
      )}
      {locale !== "az" && <input type="hidden" name="lang" value={locale} />}
      <button
        type="submit"
        className="inline-flex size-11 shrink-0 items-center justify-center text-ink"
      >
        <SearchIcon />
        <span className="sr-only">{t("search")}</span>
      </button>
    </form>
  );
}

function EmptyCollection({
  store,
  context,
  filtering,
}: {
  store: PublicStore;
  context: PageContext;
  filtering: boolean;
}) {
  const { t, locale } = context;
  return (
    <div className="grid justify-items-start gap-4 border-t border-hairline py-16 sm:py-24">
      <span aria-hidden="true" className="h-px w-10 bg-bronze" />
      <p className="font-serif text-3xl leading-tight text-balance sm:text-4xl">
        {filtering ? t("noResultsTitle") : t("emptyTitle")}
      </p>
      <p className="max-w-md text-muted">
        {filtering ? t("noResultsText") : t("emptyText")}
      </p>
      {filtering && (
        <a className="btn btn-line mt-2" href={storeHref(store.slug, locale)}>
          {t("showAll")}
        </a>
      )}
    </div>
  );
}

// ---------- product page ----------

export function ProductPage({
  store,
  product,
  context,
  url,
}: {
  store: PublicStore;
  product: PublicProduct;
  context: PageContext;
  url: string;
}) {
  const { t, locale } = context;
  const title = productTitle(product, locale);
  const message = t("whatsappMessage", { title, url });
  const back = storeHref(store.slug, locale);
  return (
    <>
      <Header
        store={store}
        context={context}
        hrefFor={(code) => productHref(store.slug, product.publicId, code)}
      />
      <main className="pb-28 lg:pb-0">
        <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-4 px-5 pt-3 sm:px-8 lg:px-12 lg:pt-6">
          <a
            href={back}
            className="inline-flex min-h-11 items-center gap-2 text-xs tracking-[0.16em] text-muted uppercase transition-colors hover:text-ink"
          >
            <ArrowLeft />
            {t("back")}
          </a>
          {/* Revealed by the client script; sharing needs JavaScript. */}
          <button
            type="button"
            hidden
            data-share={url}
            data-title={title}
            data-copied={t("linkCopied")}
            className="inline-flex min-h-11 items-center gap-2 text-xs tracking-[0.16em] text-muted uppercase transition-colors hover:text-ink"
          >
            <ShareIcon />
            <span data-share-label="" aria-live="polite">
              {t("share")}
            </span>
          </button>
        </div>
        <article className="mx-auto grid max-w-[90rem] gap-8 sm:px-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-16 lg:px-12 lg:pt-4 xl:gap-24">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <ProductImage
              slug={store.slug}
              product={product}
              context={context}
              sizes="(min-width: 1024px) 56vw, 100vw"
              eager
              transition
            />
          </div>
          <div className="enter grid content-start gap-8 px-5 sm:px-0 lg:pt-10">
            <header className="grid gap-4">
              <p className="eyebrow">
                {categoryLabel(product.category, locale)}
              </p>
              <h1 className="font-serif text-[2.75rem] leading-[1] font-light tracking-[-0.01em] text-balance sm:text-6xl">
                {title}
              </h1>
              {product.price && (
                <p className="text-xl tabular-nums">
                  <span className="sr-only">{t("price")}: </span>
                  {formatMoney(product.price, locale)}
                </p>
              )}
            </header>
            <Facts product={product} context={context} size="lg" />
            <p className="max-w-sm text-pretty text-muted">{t("inStore")}</p>
            <ContactActions store={store} t={t} message={message} />
            {(store.address || store.openingHours) && (
              <div className="grid gap-6 sm:grid-cols-2">
                {store.address && (
                  <Fact label={t("address")}>
                    <p className="text-pretty">{store.address}</p>
                    {store.mapUrl && (
                      <ExternalLink href={store.mapUrl} t={t}>
                        {t("directions")}
                      </ExternalLink>
                    )}
                  </Fact>
                )}
                {store.openingHours && (
                  <Fact label={t("hours")}>
                    <p className="whitespace-pre-line">{store.openingHours}</p>
                  </Fact>
                )}
              </div>
            )}
          </div>
        </article>
      </main>
      <MobileContactBar store={store} t={t} message={message} />
      <div className="hidden lg:block lg:pt-24">
        <Footer store={store} />
      </div>
    </>
  );
}

function ContactActions({
  store,
  t,
  message,
}: {
  store: PublicStore;
  t: Translate;
  message: string;
}) {
  if (!store.whatsapp && !store.phone) return null;
  return (
    <div className="hidden flex-wrap gap-3 lg:flex">
      {store.whatsapp && (
        <a
          className="btn btn-solid flex-1"
          href={whatsappHref(store.whatsapp, message)}
          target="_blank"
          rel="noopener noreferrer"
        >
          <WhatsappIcon />
          {t("askAbout")}
          <span className="sr-only">({t("opensNewTab")})</span>
        </a>
      )}
      {store.phone && (
        <a className="btn btn-line" href={`tel:${store.phone}`}>
          <PhoneIcon />
          {t("call")}
        </a>
      )}
    </div>
  );
}

function MobileContactBar({
  store,
  t,
  message,
}: {
  store: PublicStore;
  t: Translate;
  message: string;
}) {
  if (!store.whatsapp && !store.phone) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 border-t border-hairline bg-ivory/95 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] backdrop-blur-sm lg:hidden">
      <div className="mx-auto flex max-w-xl gap-3">
        {store.whatsapp && (
          <a
            className="btn btn-solid flex-1 px-4 tracking-[0.08em]"
            href={whatsappHref(store.whatsapp, message)}
            target="_blank"
            rel="noopener noreferrer"
          >
            <WhatsappIcon />
            {t("askShort")}
            <span className="sr-only">({t("opensNewTab")})</span>
          </a>
        )}
        {store.phone && (
          <a
            className={`btn btn-line ${store.whatsapp ? "px-4" : "flex-1"}`}
            href={`tel:${store.phone}`}
          >
            <PhoneIcon />
            {store.whatsapp ? (
              <span className="sr-only">{t("call")}</span>
            ) : (
              t("call")
            )}
          </a>
        )}
      </div>
    </div>
  );
}

// ---------- message pages ----------

export function MessagePage({
  store,
  context,
  title,
  text,
  action,
}: {
  store?: PublicStore;
  context: PageContext;
  title: string;
  text: string;
  action?: { href: string; label: string };
}) {
  return (
    <>
      {store && (
        <Header
          store={store}
          context={context}
          hrefFor={() => `/${store.slug}`}
        />
      )}
      <main className="enter mx-auto grid min-h-[60dvh] max-w-3xl content-center justify-items-start gap-5 px-5 py-20 sm:px-8">
        <span aria-hidden="true" className="h-px w-10 bg-bronze" />
        <h1 className="font-serif text-4xl leading-tight font-light text-balance sm:text-6xl">
          {title}
        </h1>
        <p className="max-w-md text-muted">{text}</p>
        {action && (
          <a className="btn btn-line mt-3" href={action.href}>
            {action.label}
          </a>
        )}
      </main>
    </>
  );
}

// ---------- icons (inline, decorative) ----------

function SearchIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-[1.125rem]"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" strokeLinecap="round" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <path
        d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowLeft() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <path
        d="M19 12H5m6-6-6 6 6 6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PhoneIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-[1.125rem] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.4"
    >
      <path
        d="M5 4h3.5l1.5 4-2 1.5a11 11 0 0 0 6.5 6.5L16 14l4 1.5V19a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1Z"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function WhatsappIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-[1.125rem] shrink-0"
      fill="currentColor"
    >
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.6 11.6 0 0 0 4.4 3.9c1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2l-.4-.2Z" />
    </svg>
  );
}
