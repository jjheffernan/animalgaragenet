# Database options (post-Supabase DB)

We still ship a **Supabase adapter** (`src/lib/server/supabase/`, `@supabase/ssr` + `@supabase/supabase-js`) for Auth / Storage / current tables. Keep those packages current even while moving **Postgres** off Supabase-hosted.

**Today:** Supabase Postgres + Auth + (optional) Storage.  
**Goal:** portable data layer; Auth/Storage can lag or stay on Supabase temporarily.

---

## Fit for Animal Garage

| Need                         | Notes                                              |
| ---------------------------- | -------------------------------------------------- |
| Auth sessions / OAuth        | Currently `@supabase/ssr` cookie PKCE               |
| App tables                   | profiles, builds, testimonials, orders mirror, UGC |
| RLS / service role           | Heavy today — any new DB needs an authZ story      |
| Multi-deploy                 | Netlify + Node containers + Cloudflare             |
| Media                        | S3/CloudFront preferred; Storage optional          |

---

## Shortlist

| Option                         | Pros                                                                 | Cons / fit                                                              | Best when                                      |
| ------------------------------ | -------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------- |
| **Neon** (serverless Postgres) | Branching, scale-to-zero, standard Postgres, works with Drizzle/Kysely | Cold starts; egress; Auth still needed elsewhere                        | Managed Postgres without Supabase bundle       |
| **Self-hosted Postgres** (Coolify / Proxmox LXC / Docker) | Full control, same schema as today via migrations                    | You own backups, HA, TLS, upgrades                                      | Homelab / Coolify already in play              |
| **Cloudflare Hyperdrive → Postgres** | Low-latency from Workers to remote Postgres                          | Still need a Postgres host; Workers driver limits                       | Cloudflare is a primary deploy target          |
| **Turso / libSQL**             | Edge replicas, simple SQLite-shaped API                              | Not Postgres; migration rewrite; weaker ecosystem for complex SQL       | Mostly read-heavy, simpler schema              |
| **PlanetScale / Vitess MySQL** | Branching workflows                                                  | MySQL dialect ≠ current Postgres migrations                             | Only if willing to rewrite SQL                 |
| **Stay on Supabase Postgres**  | Zero migration; keep Auth+DB together                                | Couples hosting to Supabase                                             | Delay cutover; keep adapter hot                |

**Not primary picks right now:** Firebase, DynamoDB, Mongo — wrong shape vs existing SQL migrations under `supabase/migrations/`.

---

## Recommended path

1. **Keep Supabase Auth (+ JS adapter updated)** while extracting DB access behind a thin repository boundary (already mostly `createAdminClient()` + repos).
2. **Target Postgres elsewhere** — prefer **Neon** *or* **self-hosted Postgres on Coolify/Proxmox** so existing SQL migrations stay usable (apply with `psql` / migrate tooling, not only Supabase CLI).
3. Introduce **Drizzle or Kysely** against `DATABASE_URL` for typed queries; Supabase client becomes Auth-only (and optional Storage).
4. If Auth also leaves Supabase later: **better-auth** or **Lucia**-style sessions on the same Postgres, or keep Supabase Auth with external DB (supported pattern via custom hooks — evaluate when ready).

---

## Adapter maintenance

| Package                 | Role                          | Policy                                      |
| ----------------------- | ----------------------------- | ------------------------------------------- |
| `@supabase/supabase-js` | Client / admin                | Track latest 2.x; bump with Dependabot      |
| `@supabase/ssr`         | Cookie SSR for SvelteKit      | Track latest; verify Kit 3 cookie API       |
| `src/lib/server/supabase/` | App adapter                 | Keep working until Auth cutover is explicit |

Do **not** delete the Supabase adapter until Auth + all repos have a replacement path and env docs are updated.

---

## Next decisions (when ready)

- [ ] Choose **Neon** vs **self-hosted Postgres** as the first non-Supabase DB
- [ ] Confirm whether **Auth stays on Supabase** for phase 1
- [ ] Pick query layer (**Drizzle** vs **Kysely** vs raw `postgres.js`)
- [ ] Plan migration of RLS policies → app-layer authZ (or Postgres RLS on new host)
