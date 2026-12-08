# Misqal landing page

Static Azerbaijani marketing page with an interactive product demo and a live
customer-catalog preview. It has no API, database or sign-in; all demo data is
sample data held in memory.

```powershell
pnpm --filter landing dev      # http://127.0.0.1:3005
pnpm --filter landing build    # static files in apps/landing/dist
```

## Languages

Azerbaijani, English and Russian, with `?lang=en` or `?lang=ru` links. The
Azerbaijani text is the key; add the other two to `src/translations.ts`.

## Cloudflare Pages

No domain is needed; the address is `https://misqal-landing.pages.dev` unless
Cloudflare reports the name as taken. One time, sign in and create the project:

```powershell
pnpm dlx wrangler@4 login
pnpm dlx wrangler@4 pages project create misqal-landing --production-branch main
```

Every release:

```powershell
pnpm --filter landing pages:deploy
```

## Before sharing the page

- Set the WhatsApp number and email in `src/config.ts`. Both are empty for now,
  so their buttons are hidden. The sign-in links use `appUrl` there.
- Confirm the sample photos may be used (see below).
- Then remove the `noindex` tag in `index.html`.

## Keeping it truthful

The demo is a separate re-implementation, not the real app. When a feature in
`apps/web` or `apps/catalog` changes, update the matching file in `src/demo` and
the feature text in `src/Site.tsx`. Do not show subscription prices.

Logos are imported from `apps/web/src/assets/branding`.

## Sample photos

`src/assets/jewelry` holds 480px copies of photos taken from the owner's public
catalog. Store and product names are invented. Confirm that you may use each
photo in advertising before publishing the page.
