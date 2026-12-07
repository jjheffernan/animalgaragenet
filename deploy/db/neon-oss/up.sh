#!/usr/bin/env bash
# Clone/update Neon upstream compose into .cache and start the lab stack.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
CACHE="$ROOT/.cache/neon-oss"
REPO_URL="${NEON_OSS_REPO:-https://github.com/neondatabase/neon.git}"
TAG="${TAG:-latest}"
PG_VERSION="${PG_VERSION:-16}"

mkdir -p "$ROOT/.cache"
if [[ ! -d "$CACHE/.git" ]]; then
	git clone --depth 1 "$REPO_URL" "$CACHE"
else
	git -C "$CACHE" fetch --depth 1 origin
	# Prefer main/master tip without assuming branch name
	default_ref="$(git -C "$CACHE" symbolic-ref refs/remotes/origin/HEAD 2>/dev/null | sed 's@^refs/remotes/origin/@@' || true)"
	git -C "$CACHE" reset --hard "origin/${default_ref:-main}"
fi

cd "$CACHE/docker-compose"
echo "Starting Neon OSS lab compose (TAG=$TAG PG_VERSION=$PG_VERSION)…"
PG_VERSION="$PG_VERSION" TAG="$TAG" docker compose up --build -d

echo
echo "Connect:"
echo "  postgresql://cloud_admin:cloud_admin@127.0.0.1:55433/postgres"
echo "Migrate:"
echo "  DATABASE_URL='postgresql://cloud_admin:cloud_admin@127.0.0.1:55433/postgres' DB_DRIVER=neon npm run db:migrate"
