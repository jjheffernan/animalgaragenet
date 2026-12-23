import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { getDbDriver, isSqlConfigured, pingDatabase } from '#lib/server/db/index.ts';

/** Liveness probe for containers, Coolify, and reverse proxies. */
export const GET: RequestHandler = async ({ url }) => {
	const deep = url.searchParams.get('deep') === '1';
	const driver = getDbDriver();
	const base = {
		ok: true,
		service: 'animalgarage-storefront',
		db: { driver, configured: isSqlConfigured() }
	};

	if (!deep) return json(base, { status: 200 });

	const ping = await pingDatabase();
	return json(
		{ ...base, db: { ...base.db, ping: { ok: ping.ok, driver: ping.driver } } },
		{ status: ping.ok || driver === 'none' ? 200 : 503 }
	);
};
