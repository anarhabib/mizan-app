# Public catalog (`apps/catalog`)

Customer storefront for each store: `/{slug}` and `/{slug}/p/{publicId}`. It renders HTML on the server and reads only the public API routes (`/api/v1/public/catalogs/...`). No Supabase, Prisma or auth code. Decisions: [catalog spec](../../docs/CATALOG_SPEC.md).

```powershell
pnpm.cmd --filter @mizan/contracts build
pnpm.cmd --filter catalog build      # dist/assets + dist/_worker.js
pnpm.cmd --filter catalog preview    # http://127.0.0.1:4000, reads .env
pnpm.cmd --filter catalog test
```

Deployment (not done, needs approval; [steps](../../docs/STAGING_DEPLOYMENT.md#public-catalog-second-pages-project)): a separate Cloudflare Pages project with `dist` as the output directory. The Cloudflare runtime differs from Node, so check changes to fetch or rendering with `pnpm dlx wrangler pages dev apps/catalog/dist` as well. `_worker.js` serves pages and proxies images; `dist/assets` are static. Set `API_ORIGIN` and `CATALOG_PROXY_SECRET` as Pages variables, and the same secret as `MIZAN_CATALOG_PROXY_SECRET` on the API. Set `VITE_CATALOG_ORIGIN` for `apps/web` so Settings shows the shareable link.

Design: own tokens in `src/styles.css` (ivory, espresso ink, bronze hairlines; Cormorant Garamond and Jost, which cover Azerbaijani and Cyrillic). Motion is a single entrance, cross-document view transitions for the product photo and hover zoom on pointer devices; all of it is off under reduced motion.
