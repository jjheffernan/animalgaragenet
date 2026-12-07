#!/usr/bin/env bash
# Apply supabase/migrations/*.sql in order to any Postgres (Neon, self-host, OSS compute, Supabase).
# Usage:
#   DATABASE_URL=postgresql://… bash scripts/db-migrate.sh
#   npm run db:migrate
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MIGRATIONS="$ROOT/supabase/migrations"
URL="${DATABASE_URL:-${SUPABASE_DATABASE_URL:-}}"

if [[ -z "$URL" ]]; then
	echo "Set DATABASE_URL (or SUPABASE_DATABASE_URL)" >&2
	exit 1
fi

if ! command -v psql >/dev/null 2>&1; then
	echo "psql not found — using docker.io/library/postgres:16-alpine client"
	PSQL=(docker run --rm -i --network host postgres:16-alpine psql "$URL" -v ON_ERROR_STOP=1)
else
	PSQL=(psql "$URL" -v ON_ERROR_STOP=1)
fi

echo "Applying migrations from $MIGRATIONS"
shopt -s nullglob
files=("$MIGRATIONS"/*.sql)
if ((${#files[@]} == 0)); then
	echo "No migration files found" >&2
	exit 1
fi

# Track applied filenames in a simple table (works without Supabase CLI).
"${PSQL[@]}" <<'SQL'
CREATE TABLE IF NOT EXISTS _ag_schema_migrations (
	filename text PRIMARY KEY,
	applied_at timestamptz NOT NULL DEFAULT now()
);
SQL

for file in "${files[@]}"; do
	name="$(basename "$file")"
	applied="$("${PSQL[@]}" -Atc "SELECT 1 FROM _ag_schema_migrations WHERE filename = '$name' LIMIT 1" || true)"
	if [[ "$applied" == "1" ]]; then
		echo "skip  $name"
		continue
	fi
	echo "apply $name"
	"${PSQL[@]}" -f "$file"
	"${PSQL[@]}" -c "INSERT INTO _ag_schema_migrations (filename) VALUES ('$name')"
done

echo "Done."
