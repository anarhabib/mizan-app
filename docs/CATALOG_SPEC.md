# Public jewelry catalog: implementation specification

Status: implemented locally in Task 28 (December 1, 2026), not deployed. The owner approved starting before pilot readiness. The approved decisions below replace the proposals where they differ.

## Approved decisions (Task 28)

| Topic | Decision |
| --- | --- |
| Publication | `Product.catalogVisible`, no separate catalog record. New products default to visible (switch "Kataloqda göstər" on create and on the product). Products that existed before the migration stay hidden. Public visibility = switch on, status `IN_STOCK`, catalog enabled. Sales, returns, repairs and status changes apply automatically; a hidden product stays hidden after a return. |
| Title | Optional `Product.catalogTitle`; otherwise the localized category. `Product.name` is never public. |
| Prices | Store setting "Məhsul qiymətini göstər", off by default. Only the fixed selling price is shown; items without one show none. When off, the API does not read or return prices. |
| Weight, purity | Store settings, on by default. |
| Store identity | `StoreCatalog` per store: name, address, phone, WhatsApp, hours, description, Instagram, map link, logo, cover. Edited by the owner in Settings. The slug is set once. |
| Photos | Processed on request with `sharp` (orientation applied, all metadata removed, WebP 480/960/1600, no upscaling), cached in API memory and in the private bucket under `catalog-copies/` (Task 29), and served only after the visibility check. No public copies are stored. Copies of replaced photos are not deleted. |
| QR and sharing | Settings and each visible product show a QR code (generated on the device with `uqr`), share, copy and PNG/SVG download. The customer product page has a Share button. |
| App | `apps/catalog`: React server rendering in one Cloudflare Pages `_worker.js`, Tailwind v4, about 1 KB of optional client script. |

Sections 3 to 7 below are the original proposal, kept for context.

## 1. Scheduling dependency

| Source | What it says |
| --- | --- |
| [AGENTS.md](../AGENTS.md) | The catalog is planned for later as a separate `apps/catalog`, server-rendered or static. It is out of scope now. No public routes, SSR or catalog code in `apps/web`. |
| [TASKS.md](../TASKS.md) | Listed under "Later". The "Before production" items (hosting, production Supabase, backup and restore, full check pass, real phone test) are unchecked. |
| [ROADMAP.md](ROADMAP.md) | Milestone 8, "Proposed": "Agree on publication controls." Milestone 2, pilot readiness, is "Next". |

To start the catalog, the owner needs to:

1. Move it ahead in the task order, or finish the earlier work first.
2. Update the "out of scope now" line in `AGENTS.md`. The separate-app and public-response-shape rules stay.
3. Approve the decisions in section 3.

Recommendation: complete pilot readiness first, in particular live Storage verification, backup and restore, and hosting. The catalog exposes the same database and photos to anonymous traffic.

## 2. What exists today

No catalog code, public data route or publication control exists. The health check is the public route in the API.

| Need | Current state | Gap |
| --- | --- | --- |
| Store address | `Store` has `organizationId`, `id`, `name` | Public slug and an on/off switch |
| Branding and contact | None. `Supplier` and `Customer` contact fields are private and unrelated | Description, logo, cover, accent, phone, WhatsApp, address, hours, links, plus an owner screen to edit them |
| Publication | `ProductStatus` only. `IN_STOCK` does not mean approved for publication | Explicit per-product publication |
| Product title | `Product.name`, free text up to 160 characters, written for staff | It may contain codes or private remarks |
| Categories | `ProductCategory` with default codes and az/en/ru labels, plus custom names and a legacy `category` string | Custom names have one language |
| Photos | One per product, private bucket, signed URLs lasting 60 or 300 seconds | Additional images, stable URLs for link previews, smaller sizes |
| Photo processing | The web client re-encodes to JPEG with a 1600px longest side, which drops EXIF | The API checks type and size only. A direct upload can keep EXIF, including GPS location |
| Rate limiting | None | Required by `AGENTS.md` |
| Caching | Protected routes send `private, no-store` | Public cache policy |

`Product.code`, `note`, `fixedSellingAmount`, acquisition fields, gemstone `note` and `reportNumber`, supplier links and movements must stay private.

## 3. Decisions to approve

| # | Question | Proposed answer |
| --- | --- | --- |
| 1 | How is a product published? | Opt in per product, off by default. Add bulk publish later if needed. |
| 2 | Who can publish and edit the storefront? | Owner only, enforced by the API. |
| 3 | What happens when an item is sold, in repair or unavailable? | It disappears. Its link shows "no longer available" with a route back to the collection. A return to stock restores it if it is still published. |
| 4 | Which title is shown? | An optional public title. Without one, show the localized category label. Never fall back to `Product.name`. |
| 5 | Show gemstones? | Defer. If added: type, count, total carats and origin, with origin always shown so lab-grown or simulated stones are not mistaken for natural ones. |
| 6 | Which weight? | `weight` (the recorded item weight). Keep `netGoldWeight` private. |
| 7 | Additional images? | Version 1 shows the one existing photo. A gallery is a separate task. |
| 8 | Search engine indexing? | `noindex` by default with an owner switch. QR visits and link previews work either way. |
| 9 | Web address? | A catalog subdomain with `/{slug}`. The slug is set once, because printed QR codes depend on it. |
| 10 | New dependencies? | `sharp` in the API for public image copies, and `@fastify/rate-limit` or the host's edge rate limiting. `sharp` build scripts are currently disabled in `pnpm-workspace.yaml`. |

## 4. Architecture (proposed)

`apps/catalog` renders HTML on the server with React and Tailwind v4, deployed as Cloudflare Pages Functions in a separate Pages project. It reads the public Fastify routes. It has no Supabase client, Prisma import or auth code.

- Product, category, search and language state live in the URL. Links and GET forms work without client JavaScript. Add a small script only where an interaction needs it.
- This version does not need TanStack Router or TanStack Query. Add them only if client-side state appears.
- It imports `@mizan/contracts` for types, category labels and decimal strings. It has its own styles and does not import `apps/web` components.
- Routes: `/{slug}` and `/{slug}/p/{publicId}`.
- Risk: staging runs the API on Render. A free instance that sleeps would delay the first QR visit whenever the cache is empty. Check the hosting plan and measure this before launch.

## 5. Data model (proposed, additive migration)

New tables, so existing rows are not rewritten:

- `StoreCatalog`: primary key `(organizationId, storeId)`; `slug` unique across the system; `enabled` default false; `indexable` default false; `displayName`, `description`, `accentColor`, `phone`, `whatsapp`, `address`, `openingHours`, `mapUrl`, `instagramUrl`, `logoObjectKey`, `coverObjectKey`. All branding and contact fields are optional.
- `CatalogProduct`: primary key `(organizationId, storeId, productId)`; composite foreign key to `Product`; random unique `publicId`; `publicTitle`; public photo keys; `publishedAt`; `unpublishedAt`.

Unpublishing sets `unpublishedAt` and keeps `publicId`, so republishing restores the same link. Deleting an unused product must handle its publication row in the same transaction.

Validate on write: slug format and reserved words, E.164 phone numbers, `https` links, six-digit hex accent.

## 6. Public API (proposed)

A separate Fastify plugin, registered outside `requestContextRoutes` so public routes do not share its auth setup or cache header. GET only.

| Route | Returns |
| --- | --- |
| `/api/v1/public/catalogs/:slug` | Storefront profile and categories that have visible products, without counts |
| `/api/v1/public/catalogs/:slug/products?category=&q=&cursor=` | A page of products and `nextCursor`, without a total |
| `/api/v1/public/catalogs/:slug/products/:publicId` | One product |
| `/api/v1/public/catalogs/:slug/media/:mediaId/:size` | A processed image at a stable URL |

A product is visible only when the catalog is enabled, `unpublishedAt` is empty and the status is `IN_STOCK`. Every query applies this rule and the scope resolved from the slug on the server. The client never sends organization or store IDs.

Public product fields: `publicId`, `title` (nullable), `category` (`code`, `name`), `purity`, `weight` (three-decimal string), `image` (nullable).

Public store fields: `slug`, `name`, `indexable` and the configured branding and contact fields. Omit empty ones.

- Define new contract types such as `PublicProduct`. Do not derive them from `ProductDetail` with `Omit`.
- Use an explicit Prisma `select` and a field-by-field presenter. Do not reuse `listFields`, which selects sale debt.
- Search only `publicTitle` and category labels. Searching `name`, `code` or `note` would reveal private text through the results.
- An unknown slug, a disabled catalog, another store's `publicId` and a hidden product all return the same 404 body. The page can still offer a link to the collection when the slug is valid.
- Limit query length and page size. Reject unknown parameters.
- Rate limit by visitor address. Server rendering makes API requests come from the host, so enforce visitor limits at the catalog edge and add an API limit that cannot be bypassed by calling it directly. Configure trusted proxies before relying on client addresses.
- Cache for at most 60 seconds so that sold or unpublished items disappear promptly. Do not use stale-while-revalidate beyond that window.

Owner routes under the existing protected scope: read and update `StoreCatalog`, upload logo and cover, publish and unpublish a product.

## 7. Photos

On publish, the API reads the private original, validates the decoded image, applies orientation, strips all metadata and writes copies about 480, 960 and 1600px wide without upscaling. Public routes serve only these copies, after the visibility check. The originals and their signed URLs stay private.

Publishing fails safely if processing fails. A product without a photo can be published and shows a neutral placeholder. Image cache time follows the 60-second rule. Copies already saved by a visitor or messaging app cannot be recalled.

## 8. Experience and design (proposed)

The catalog has its own tokens. It shares nothing visual with the dashboard.

- Light theme only in version 1: ivory background, deep brown-charcoal text, muted bronze details. A serif is used for store name and headings, a sans-serif for product facts. Choose self-hosted fonts that cover Azerbaijani letters, including `ə`, and Cyrillic.
- The store accent decorates rules and selection marks. Text and buttons keep fixed colors that pass WCAG AA.
- Header: logo or store name, search, contact, language. On small screens, categories are one horizontally scrollable row of links.
- Hero: shown only with a cover image. Otherwise a compact store name and description lead straight into products.
- Grid: two columns on phones, three on tablets, four on desktop. Consistent 4:5 frames, no card borders or shadows. Crop with care: check real photos, and use `contain` on a tinted frame if cropping cuts off jewelry.
- Card: image, title or category, weight in grams, purity as fineness. No price, status or stock count.
- Detail: large image, then title, weight and purity. Two columns on desktop. On phones, a bottom contact bar that respects the safe area.
- Contact: show only configured actions. WhatsApp opens a prefilled localized message with the item title and its catalog link. With no contact details, show no contact button.
- States: empty catalog, no search results with a reset link, missing photo, failed image, unavailable item, unknown catalog.
- Motion: slight image zoom on hover-capable devices only, disabled for reduced motion.
- Languages: az (default), en and ru through a `lang` URL parameter, kept in links, with the matching `<html lang>`. Owner-written text and custom category names appear as entered.
- Use no assets from another brand. `BrandMark` and Misqal artwork do not replace a store logo.

## 9. Sharing, SEO and performance

- Server-rendered title, description, canonical URL, language alternates and Open Graph tags for store and product pages. The preview image is the product photo, then cover, then logo, otherwise omitted. Prices never appear in metadata or structured data.
- `robots` follows `indexable`. Noindex pages must still be readable by preview crawlers.
- Responsive `srcset`, fixed aspect ratios, lazy loading below the first row, and high fetch priority for the detail image.
- Targets on a mid-range phone: LCP under 2.5s, CLS under 0.1, little or no JavaScript.
- Send a content security policy and render all owner text escaped.
- QR code generation is a separate decision. Version 1 provides the catalog URL.

## 10. Verification

| Acceptance criterion | Check |
| --- | --- |
| 1. No login | API and browser test without credentials |
| 2. Only public products | Integration cases for disabled catalog, never published, unpublished, sold, in repair, unavailable, returned to stock |
| 3 and 4. No prices or internal data | Exact response key allow-list. Seed unique marker values in every private field and assert that they are absent from API bodies, HTML, metadata and headers. Search for a private marker returns nothing |
| 5. Browse and search | Pagination, category and search tests, including Azerbaijani and Russian text |
| 6. Details | Detail and unavailable-item tests |
| 7. Contact | Configured, partial and empty contact data |
| 8. Isolation | Two organizations, and two stores in one organization: cross-slug IDs, media and cursors return 404 or nothing |
| 9. Mobile and desktop | Chromium at 320, 390 and 1280px. Physical iOS and Android reported separately |
| 10. Images | Missing and failed images, extreme aspect ratios, and a photo with GPS EXIF whose public copies contain no metadata |
| 11. Empty states | Empty catalog and missing photo |
| 12. Localization | Key parity and rendered pages in az, en and ru |
| 13. Internal app | Existing API, contracts and web tests |

Also test that only owners can publish or edit the storefront, rate limit responses, cache headers, and the migration on a populated disposable database.

## 11. Delivery order

Each step is a separate reviewable PR.

1. Schema, public contracts, owner publication routes and security tests.
2. Image processing and media routes.
3. Public read routes, rate limiting and caching.
4. Owner controls in `apps/web`: storefront settings and product publication. These are authenticated screens, not catalog pages.
5. `apps/catalog` storefront and detail pages, localization and metadata.
6. Staging deployment, link preview checks, physical device checks and a performance pass, each with approval.

Out of scope: cart, checkout, payments, customer accounts, orders, prices, subscriptions, barcode scanning and inventory features.
