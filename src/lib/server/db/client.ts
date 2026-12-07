import { createClient, type Client as LibsqlClient } from '@libsql/client';
import postgres, { type Sql } from 'postgres';
import {
	DB_DRIVER,
	DATABASE_URL,
	SUPABASE_DATABASE_URL,
	TURSO_DATABASE_URL,
	TURSO_AUTH_TOKEN
} from '$app/env/private';
import { isPostgresDriver, resolveDbConfig, type DbDriver } from './config.ts';

let pg: Sql | null = null;
let libsql: LibsqlClient | null = null;

function envMap(): Record<string, string | undefined> {
	return {
		DB_DRIVER,
		DATABASE_URL,
		SUPABASE_DATABASE_URL,
		TURSO_DATABASE_URL
	};
}

export function getDbDriver(): DbDriver {
	return resolveDbConfig(envMap()).driver;
}

export function isSqlConfigured(): boolean {
	const { driver, url } = resolveDbConfig(envMap());
	return driver !== 'none' && Boolean(url);
}

/** Postgres-compatible client (self-hosted, Neon cloud/OSS compute, Supabase PG, Hyperdrive). */
export function getPostgres(): Sql | null {
	const { driver, url } = resolveDbConfig(envMap());
	if (!url || !isPostgresDriver(driver)) return null;
	if (!pg) {
		pg = postgres(url, {
			max: 10,
			idle_timeout: 20,
			connect_timeout: 10,
			// Neon pooler + Hyperdrive: avoid prepared statements across pooled backends
			prepare: driver === 'postgres' || driver === 'supabase-pg'
		});
	}
	return pg;
}

/** Turso / libSQL client. */
export function getLibsql(): LibsqlClient | null {
	const { driver, url } = resolveDbConfig({
		...envMap(),
		DATABASE_URL: DATABASE_URL || TURSO_DATABASE_URL
	});
	if (driver !== 'turso' || !url) return null;
	if (!libsql) {
		libsql = createClient({
			url,
			authToken: TURSO_AUTH_TOKEN
		});
	}
	return libsql;
}

/** True when a SQL backend is reachable for health checks (lazy connect). */
export async function pingDatabase(): Promise<{ ok: boolean; driver: DbDriver; error?: string }> {
	const driver = getDbDriver();
	if (driver === 'none') return { ok: false, driver, error: 'not configured' };

	try {
		if (isPostgresDriver(driver)) {
			const sql = getPostgres();
			if (!sql) return { ok: false, driver, error: 'no url' };
			await sql`select 1 as ok`;
			return { ok: true, driver };
		}
		if (driver === 'turso') {
			const client = getLibsql();
			if (!client) return { ok: false, driver, error: 'no url' };
			await client.execute('select 1');
			return { ok: true, driver };
		}
		return { ok: false, driver, error: 'unsupported' };
	} catch (err) {
		return { ok: false, driver, error: err instanceof Error ? err.message : String(err) };
	}
}
