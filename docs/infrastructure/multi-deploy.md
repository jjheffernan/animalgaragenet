# Multi-target deployment

One codebase, several runtimes. Pick the adapter with `ADAPTER` at build time.

| Target                        | Adapter      | How to run                                                        |
| ----------------------------- | ------------ | ----------------------------------------------------------------- |
| **Netlify** (current)         | `netlify`    | Git → Netlify; `netlify.toml` sets `ADAPTER=netlify`              |
| **Cloudflare Workers**        | `cloudflare` | `ADAPTER=cloudflare npm run build` → `npx wrangler deploy`        |
| **Coolify / Podman / Docker** | `node`       | `docker compose up --build` or Coolify Dockerfile build           |
| **Proxmox LXC / bare metal**  | `node`       | Container image **or** `ADAPTER=node npm run build && node build` |
| **adapter-auto** (CI default) | `auto`       | Detects Netlify/Cloudflare/Vercel when `ADAPTER` unset            |

```bash
ADAPTER=auto npm run build       # default
ADAPTER=node npm run build       # containers / VPS / Coolify
ADAPTER=netlify npm run build    # Netlify Functions
ADAPTER=cloudflare npm run build # Cloudflare Workers
```

Resolver: `scripts/resolve-adapter.ts` (wired from `vite.config.ts`).

---

## Netlify + animalgarage.net SSL

Custom-domain CA errors are almost always DNS / certificate provisioning, not app code.

1. **DNS** — Apex and `www` point at Netlify (A/ALIAS/ANAME or CNAME per Netlify Domain management).
2. **CAA** — If you publish CAA records, allow Let’s Encrypt (and Google Trust if Netlify uses it):
   ```
   animalgarage.net. CAA 0 issue "letsencrypt.org"
   ```
3. **Netlify** — Domain management → `animalgarage.net` → **Provision certificate** / retry HTTPS.
4. **Env** — Set `PUBLIC_SITE_URL=https://animalgarage.net` (and Supabase Auth Site URL + redirect URLs to the same host).
5. **OAuth / Saleor webhooks** — Update callback and webhook URLs to `https://animalgarage.net/...`.

Until the cert is valid, keep the `*.netlify.app` URL as a fallback for auth testing; production hostname guards already treat both `animalgarage.net` and `*.netlify.app` as production.

---

## Container (Podman, Docker, Coolify, Proxmox LXC)

Files: `Dockerfile`, `compose.yaml`, `.dockerignore`.

```bash
# Build & run locally
cp .env.example .env   # fill secrets
docker compose up --build
# or
podman compose up --build

curl -s http://127.0.0.1:3000/api/health
```

**Coolify:** New resource → Dockerfile → set env from `.env.example`; health path `/api/health`; HTTPS at the Coolify proxy. Ensure `ORIGIN` / `PUBLIC_SITE_URL` match the public URL; keep `PROTOCOL_HEADER` / `HOST_HEADER` as in the compose file when behind a reverse proxy.

**Proxmox LXC (Docker inside):** Install Docker/Podman in the CT, then same compose. Or skip Docker: Node 24+, `ADAPTER=node npm ci && npm run build && node build` behind Caddy/nginx TLS.

**Proxy headers (adapter-node):**

| Variable          | Typical value              |
| ----------------- | -------------------------- |
| `ORIGIN`          | `https://animalgarage.net` |
| `PROTOCOL_HEADER` | `x-forwarded-proto`        |
| `HOST_HEADER`     | `x-forwarded-host`         |
| `ADDRESS_HEADER`  | `x-forwarded-for`          |
| `XFF_DEPTH`       | `1` (trusted proxies)      |

---

## Cloudflare Workers

```bash
ADAPTER=cloudflare npm run build
npx wrangler deploy
```

Config: `wrangler.jsonc`. Bind secrets with `wrangler secret put …` (same names as `.env.example`). Custom domain: Cloudflare dashboard → Workers → Triggers → Custom Domains (`animalgarage.net`).

---

## Shared cutover checklist

For **any** target when the public URL is `https://animalgarage.net`:

- [ ] `PUBLIC_SITE_URL=https://animalgarage.net`
- [ ] Supabase Auth Site URL + redirect allowlist include that origin
- [ ] Saleor webhook URL updated
- [ ] OAuth provider redirect URIs (via Supabase) still valid
- [ ] `SITE_LOCKED` only if you want maintenance mode
- [ ] Never set `DEV_ADMIN` / `LOCAL_DEV_AUTH` on a public host

Health: `GET /api/health` → `{ "ok": true }` · `?deep=1` pings SQL when configured.

**Database stacks:** [database-options.md](./database-options.md) · `deploy/db/` (Postgres, Neon OSS, Turso, Hyperdrive).
