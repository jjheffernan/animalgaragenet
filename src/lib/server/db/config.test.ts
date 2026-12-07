import { describe, expect, it } from 'vitest';
import { isPostgresDriver, resolveDbConfig } from './config.ts';

describe('resolveDbConfig', () => {
	it('returns none when unset', () => {
		expect(resolveDbConfig({})).toEqual({ driver: 'none', url: null });
	});

	it('infers neon from host', () => {
		const url = 'postgresql://u:p@ep-x.us-east-2.aws.neon.tech/neondb';
		expect(resolveDbConfig({ DATABASE_URL: url })).toEqual({ driver: 'neon', url });
	});

	it('infers supabase-pg from host', () => {
		const url = 'postgresql://postgres:pw@db.abc.supabase.co:5432/postgres';
		expect(resolveDbConfig({ SUPABASE_DATABASE_URL: url })).toEqual({
			driver: 'supabase-pg',
			url
		});
	});

	it('infers turso from libsql URL', () => {
		const url = 'libsql://example.turso.io';
		expect(resolveDbConfig({ DATABASE_URL: url })).toEqual({ driver: 'turso', url });
	});

	it('honors explicit DB_DRIVER', () => {
		const url = 'postgresql://postgres:postgres@127.0.0.1:5432/animalgarage';
		expect(resolveDbConfig({ DATABASE_URL: url, DB_DRIVER: 'hyperdrive' })).toEqual({
			driver: 'hyperdrive',
			url
		});
	});

	it('isPostgresDriver', () => {
		expect(isPostgresDriver('neon')).toBe(true);
		expect(isPostgresDriver('turso')).toBe(false);
		expect(isPostgresDriver('none')).toBe(false);
	});
});
