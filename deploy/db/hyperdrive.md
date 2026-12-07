# Cloudflare Hyperdrive → Postgres

Hyperdrive pools connections from Workers to **any** Postgres (Neon Cloud, self-hosted, Supabase PG, Neon OSS compute).

## Create

```bash
npx wrangler hyperdrive create animalgarage \
  --connection-string="$DATABASE_URL"
```

Copy the returned `id` into `wrangler.jsonc`:

```jsonc
"hyperdrive": [
  {
    "binding": "HYPERDRIVE",
    "id": "YOUR_HYPERDRIVE_ID"
  }
]
```

## App env on Workers

Set:

```bash
DB_DRIVER=hyperdrive
# Connection string is usually taken from the Hyperdrive binding at runtime;
# for Node/local use the same DATABASE_URL as the origin Postgres.
DATABASE_URL=postgresql://…
```

Build/deploy:

```bash
npm run build:cloudflare
npx wrangler deploy
```

Origin Postgres must allow Cloudflare Hyperdrive IPs (or sit on a reachable network). Same SQL migrations: `npm run db:migrate` against the origin URL.
