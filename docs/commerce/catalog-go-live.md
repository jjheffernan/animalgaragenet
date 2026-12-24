# Catalog + prices go-live

**Products and prices live in Saleor**, not in app Postgres (`DATABASE_URL` / Neon / Supabase).

| Concern                                           | System                            |
| ------------------------------------------------- | --------------------------------- |
| Products, variants, SKUs, prices, stock, checkout | **Saleor**                        |
| Auth, builds, order mirrors, alerts, UGC          | **App Postgres** (`DATABASE_URL`) |

Storefront already swaps mock → Saleor when `PUBLIC_SALEOR_API_URL` is set.

---

## 1. Point the storefront at Saleor

Local `.env` and Netlify (all contexts that serve users):

```env
PUBLIC_SALEOR_API_URL=https://<your-saleor-host>/graphql/
SALEOR_CHANNEL=default-channel
```

If your channel slug is not `us`/`eu`/`jp` and you use locale mapping, set:

```env
SALEOR_LOCALE_CHANNELS={"en-US":"default-channel"}
```

Redeploy Netlify after env changes.

Smoke:

```bash
npx tsx --env-file=.env scripts/probe-saleor.ts
npm run test:readiness
```

---

## 2. Saleor Dashboard — first real products

1. Confirm channel slug matches `SALEOR_CHANNEL`.
2. Create product + at least one variant.
3. On that channel: set **price**, publish / available for purchase, add media.
4. Optional metadata keys the storefront reads:
   - `productType` (e.g. `GIFT_CARD`)
   - `tags` (`staff-pick`, `clearance`, …)
   - `brand`, `fitment`, `compareAtPrice`
   - `publicSlug` — storefront URL slug when the Saleor slug is an internal SKU
5. Assign categories/collections whose slugs match shop/parts filters.
6. **Public product URLs** use a readable slug, not the variant SKU:
   - Preferred: set Saleor **product slug** to a human slug (e.g. `gymkhana-vinyl-stickers`). Keep internal codes on **variant SKU** (`HH-00014`).
   - Alternate: leave the Saleor slug as the internal code and set metadata `publicSlug=gymkhana-vinyl-stickers`.
   - Old `/shop/hh-00014` (and SKU) URLs 301 to the public slug once either value is live.

Do **not** introduce a separate public AG SKU for links. Readable slugs are the storefront identifier.

Payment App (Stripe) is **not** required to show catalog prices — only for checkout pay.

---

## 3. App DB (accounts / mirrors) — separate track

```bash
npm run db:up:postgres          # or Neon Cloud DATABASE_URL
export DATABASE_URL=postgresql://animalgarage:animalgarage@127.0.0.1:5432/animalgarage
export DB_DRIVER=postgres
npm run db:migrate
```

Keep Supabase Auth vars if you stay on Supabase for sign-in. See [database-options.md](../infrastructure/database-options.md).

---

## 4. Production note

On `animalgarage.net`, mock catalog fallback is **disabled**. Missing or failing Saleor → catalog error, not mock merch. Set env and verify probe before relying on shop pages.
