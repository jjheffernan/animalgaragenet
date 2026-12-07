/**
 * Portable DB config. Auth can stay on Supabase while SQL uses DATABASE_URL.
 *
 * Drivers: postgres | neon | supabase-pg | hyperdrive | turso | none
 */
export type DbDriver = 'postgres' | 'neon' | 'supabase-pg' | 'hyperdrive' | 'turso' | 'none';

const PG_DRIVERS = new Set<DbDriver>(['postgres', 'neon', 'supabase-pg', 'hyperdrive']);

export function isPostgresDriver(driver: DbDriver): boolean {
	return PG_DRIVERS.has(driver);
}

/** Resolve from env map (process.env or SvelteKit private env). */
export function resolveDbConfig(env: Record<string, string | undefined>): {
	driver: DbDriver;
	url: string | null;
} {
	const explicit = env.DB_DRIVER?.trim().toLowerCase() as DbDriver | undefined;
	const url =
		env.DATABASE_URL?.trim() ||
		env.SUPABASE_DATABASE_URL?.trim() ||
		env.TURSO_DATABASE_URL?.trim() ||
		null;

	if (explicit) {
		if (
			![
				'postgres',
				'neon',
				'supabase-pg',
				'hyperdrive',
				'turso',
				'none'
			].includes(explicit)
		) {
			throw new Error(`Unknown DB_DRIVER="${explicit}"`);
		}
		return { driver: explicit, url: explicit === 'none' ? null : url };
	}

	if (!url) return { driver: 'none', url: null };
	if (url.startsWith('libsql:') || url.startsWith('file:')) return { driver: 'turso', url };
	if (/supabase\.co/i.test(url)) return { driver: 'supabase-pg', url };
	if (/neon\.tech/i.test(url) || /neon\.build/i.test(url)) return { driver: 'neon', url };
	return { driver: 'postgres', url };
}
