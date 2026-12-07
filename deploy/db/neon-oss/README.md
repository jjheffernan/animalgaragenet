# Neon OSS (local / lab)

Upstream Neon docker-compose is **for experimenting with the storage stack**, not a turnkey production deploy. We vendor a fetch script so the option stays available without bitrotting a full copy in-tree.

## Upstream

- Repo: https://github.com/neondatabase/neon
- Compose: `docker-compose/docker-compose.yml`
- Docs: https://github.com/neondatabase/neon/blob/main/docs/docker.md

Default connect (after upstream compose is up):

```text
postgresql://cloud_admin:cloud_admin@127.0.0.1:55433/postgres
```

## Bring up

```bash
npm run db:up:neon-oss
# or
bash deploy/db/neon-oss/up.sh
```

Then:

```bash
export DATABASE_URL='postgresql://cloud_admin:cloud_admin@127.0.0.1:55433/postgres'
export DB_DRIVER=neon
npm run db:migrate
```

## Production self-host note

A real Neon OSS deployment needs pageserver(s), safekeeper quorum, object storage, storage controller + metadata Postgres, compute, and usually proxy/Redis. Prefer **plain Postgres** (`deploy/db/compose.postgres.yaml`) or **Neon Cloud** for production until you intentionally staff that ops surface.
