import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** Liveness probe for containers, Coolify, and reverse proxies. */
export const GET: RequestHandler = async () => {
	return json({ ok: true, service: 'animalgarage-storefront' }, { status: 200 });
};
