#!/usr/bin/env bash
# Repair agent skill symlinks after clone (AUD-P2-020).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
AGENTS="$ROOT/agents"
CURSOR_SKILLS="$ROOT/.cursor/skills"
CURSOR_RULES="$ROOT/.cursor/rules"
HOME_CURSOR="${HOME}/.cursor/skills-cursor"
PLUGIN_CACHE="${HOME}/.cursor/plugins/cache/cursor-public"

link_cursor_skill() {
	local name="$1"
	local target="$2"
	ln -sfn "$target" "$AGENTS/$name"
	mkdir -p "$CURSOR_SKILLS"
	ln -sfn "../../agents/$name" "$CURSOR_SKILLS/$name"
}

# Newest directory under a plugin cache root (mtime). Prefer release_* when present.
latest_plugin_dir() {
	local base="$1"
	[[ -d "$base" ]] || return 1
	local d newest="" newest_mtime=-1 mtime
	shopt -s nullglob
	local releases=("$base"/release_*)
	if ((${#releases[@]} > 0)); then
		printf '%s\n' "$(printf '%s\n' "${releases[@]}" | sort -V | tail -1)"
		shopt -u nullglob
		return 0
	fi
	for d in "$base"/*/; do
		[[ -d "$d" ]] || continue
		mtime=$(stat -f '%m' "$d" 2>/dev/null || stat -c '%Y' "$d" 2>/dev/null || echo 0)
		if ((mtime >= newest_mtime)); then
			newest_mtime=$mtime
			newest=${d%/}
		fi
	done
	shopt -u nullglob
	[[ -n "$newest" ]] || return 1
	printf '%s\n' "$newest"
}

# Repo-owned skills already live under agents/ — only expose .cursor/skills twins.
# Do not ln -sfn agents/X → agents/X (that creates a nested self-symlink).
mkdir -p "$CURSOR_SKILLS"
for name in ponytail caveman; do
	ln -sfn "../../agents/$name" "$CURSOR_SKILLS/$name"
done
rm -f "$AGENTS/ponytail/ponytail" "$AGENTS/caveman/caveman"

if [[ -d "$HOME_CURSOR" ]]; then
	for name in automate babysit canvas create-hook create-rule create-skill create-subagent \
		loop migrate-to-skills onboard review review-bugbot review-security sdk shell \
		split-to-prs statusline update-cli-config update-cursor-settings; do
		if [[ -e "$HOME_CURSOR/$name" ]]; then
			link_cursor_skill "$name" "$HOME_CURSOR/$name"
		fi
	done
else
	echo "skip: $HOME_CURSOR not found — install Cursor IDE for default agent skills"
fi

# Svelte + Supabase plugin skills (hash dirs change on plugin update).
SVELTE_ROOT="$(latest_plugin_dir "$PLUGIN_CACHE/svelte" || true)"
if [[ -n "${SVELTE_ROOT:-}" ]]; then
	link_cursor_skill svelte-code-writer "$SVELTE_ROOT/skills/svelte-code-writer"
	link_cursor_skill svelte-core-bestpractices "$SVELTE_ROOT/skills/svelte-core-bestpractices"
	ln -sfn "$SVELTE_ROOT/agents/svelte-file-editor.md" "$AGENTS/svelte-file-editor.md"
	mkdir -p "$CURSOR_RULES"
	if [[ -f "$SVELTE_ROOT/rules/svelte-mcp-tools.mdc" ]]; then
		ln -sfn "$SVELTE_ROOT/rules/svelte-mcp-tools.mdc" "$CURSOR_RULES/svelte-mcp-tools.mdc"
	fi
	echo "linked Svelte plugin skills from $SVELTE_ROOT"
else
	echo "skip: Svelte plugin cache missing — enable plugins.svelte in .cursor/settings.json"
fi

SUPABASE_ROOT="$(latest_plugin_dir "$PLUGIN_CACHE/supabase" || true)"
if [[ -n "${SUPABASE_ROOT:-}" ]]; then
	link_cursor_skill supabase "$SUPABASE_ROOT/skills/supabase"
	link_cursor_skill supabase-postgres-best-practices \
		"$SUPABASE_ROOT/skills/supabase-postgres-best-practices"
	echo "linked Supabase plugin skills from $SUPABASE_ROOT"
else
	echo "skip: Supabase plugin cache missing — enable plugins.supabase in .cursor/settings.json"
fi

# skills.sh Saleor install (project lockfile) — restore then link for Cursor discovery
if [[ -f "$ROOT/skills-lock.json" ]] && command -v npx >/dev/null 2>&1; then
	if [[ ! -f "$ROOT/.agents/skills/saleor-core/SKILL.md" ]]; then
		(cd "$ROOT" && npx skills install -y -p) || echo "skip: skills install failed"
	fi
fi
if [[ -d "$ROOT/.agents/skills/saleor-core" ]]; then
	ln -sfn ../.agents/skills/saleor-core "$AGENTS/saleor-core"
	ln -sfn ../../.agents/skills/saleor-core "$CURSOR_SKILLS/saleor-core"
	echo "linked saleor-core from .agents/skills"
fi

for entry in "$AGENTS"/supabase "$AGENTS"/supabase-postgres-best-practices \
	"$AGENTS"/svelte-code-writer "$AGENTS"/svelte-core-bestpractices "$AGENTS"/svelte-file-editor.md \
	"$AGENTS"/saleor-core; do
	name="$(basename "$entry")"
	if [[ -L "$entry" ]] && [[ ! -e "$entry" ]]; then
		echo "broken: agents/$name — enable plugins or run: npx skills install -y -p"
	elif [[ -e "$entry" ]]; then
		echo "ok: agents/$name"
	fi
done

echo "Agent skill symlinks refreshed. Verify: ls -la agents/ponytail .cursor/skills/ponytail"
