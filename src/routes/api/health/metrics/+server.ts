import { METRICS_TOKEN } from '$app/env/private';
import { isProductionSiteUrl } from '#lib/server/auth/local-dev.ts';
import { renderPrometheusMetrics } from '#lib/server/observability/metrics.ts';
import type { RequestHandler } from './$types';

/** Prometheus text exposition for Grafana Mimir / Alloy scrape targets. */
export const GET: RequestHandler = async ({ request }) => {
	const token = METRICS_TOKEN?.trim();
	if (isProductionSiteUrl()) {
		if (!token) {
			return new Response('Not found', { status: 404 });
		}
		const auth = request.headers.get('authorization') ?? '';
		if (auth !== `Bearer ${token}`) {
			return new Response('Unauthorized', { status: 401 });
		}
	}

	return new Response(renderPrometheusMetrics(), {
		headers: {
			'content-type': 'text/plain; version=0.0.4; charset=utf-8',
			'cache-control': 'no-store'
		}
	});
};
