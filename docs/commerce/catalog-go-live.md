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
5. Assign categories/collections whose slugs match shop/parts filters.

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
