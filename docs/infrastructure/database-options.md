# Database options

Portable SQL via `DATABASE_URL` + `DB_DRIVER`. Supabase Auth adapter stays in tree (`src/lib/server/supabase/`).

App client: `src/lib/server/db/` (`getPostgres()`, `getLibsql()`, `pingDatabase()`).  
Health: `GET /api/health` · deep probe `GET /api/health?deep=1`.

---

## Drivers

| `DB_DRIVER`   | Stack                         | Bring up                                                 |
| ------------- | ----------------------------- | -------------------------------------------------------- |
| `postgres`    | Self-hosted Postgres 16       | `npm run db:up:postgres`                                 |
| `neon`        | Neon Cloud **or** OSS compute | Cloud URL **or** `npm run db:up:neon-oss`                |
| `supabase-pg` | Supabase-hosted Postgres      | Existing `SUPABASE_DATABASE_URL`                         |
| `hyperdrive`  | CF Hyperdrive → Postgres      | [deploy/db/hyperdrive.md](../../deploy/db/hyperdrive.md) |
| `turso`       | Turso / libSQL                | `npm run db:up:turso`                                    |
| `none`        | No SQL client                 | (default when unset)                                     |

If `DB_DRIVER` is omitted, the URL host is inferred (`neon.tech` → `neon`, `supabase.co` → `supabase-pg`, `libsql:` → `turso`, else `postgres`).

---

## Runbooks

### Self-hosted Postgres (Coolify / Podman / Proxmox)

```bash
npm run db:up:postgres
export DATABASE_URL=postgresql://animalgarage:animalgarage@127.0.0.1:5432/animalgarage
export DB_DRIVER=postgres
npm run db:migrate
```

Compose: `deploy/db/compose.postgres.yaml`. Point Coolify/LXC at the same image/volume pattern.

### Neon Cloud

```bash
export DATABASE_URL='postgresql://…@ep-….neon.tech/neondb?sslmode=require'
export DB_DRIVER=neon
npm run db:migrate
```

### Neon OSS (lab)

```bash
npm run db:up:neon-oss   # clones upstream compose into .cache/neon-oss
export DATABASE_URL='postgresql://cloud_admin:cloud_admin@127.0.0.1:55433/postgres'
export DB_DRIVER=neon
npm run db:migrate
```

Details: `deploy/db/neon-oss/README.md`. Upstream compose is **experimental**, not production HA.

### Cloudflare Hyperdrive

Create Hyperdrive against any Postgres origin, bind in `wrangler.jsonc`, set `DB_DRIVER=hyperdrive`. See `deploy/db/hyperdrive.md`.

### Turso / libSQL

```bash
npm run db:up:turso
export DB_DRIVER=turso
export TURSO_DATABASE_URL=http://127.0.0.1:8080
# Postgres SQL migrations do not apply — plan a SQLite-shaped schema before using in prod
```

### Supabase Postgres (current default)

Keep `SUPABASE_DATABASE_URL` + Auth keys. Optional: also set `DATABASE_URL` to the same string and `DB_DRIVER=supabase-pg` to use `getPostgres()` beside the Supabase JS client.

---

## Migrations

`supabase/migrations/*.sql` apply to **any Postgres** target:

```bash
DATABASE_URL=… npm run db:migrate
```

Uses `psql`, or a one-shot `postgres:16-alpine` container if `psql` is missing. Tracks filenames in `_ag_schema_migrations`.

Turso needs a separate migration story (not Postgres SQL).

---

## Recommended direction

1. Phase 1: **Neon Cloud** or **self-hosted Postgres** + keep Supabase Auth.
2. Keep **Neon OSS** script available for bespoke scale-out labs.
3. Add **Hyperdrive** when Cloudflare Workers is a primary edge.
4. Treat **Turso** as optional edge SQLite — only after an explicit schema port.

Supabase JS packages stay Dependabot-tracked until Auth is cut over.
