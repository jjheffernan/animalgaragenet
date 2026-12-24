import { isRedirect } from '@sveltejs/kit';
import { describe, expect, it } from 'vitest';
import { load } from '../../src/routes/shop/[slug]/+page.server';
import type { PageServerLoadEvent } from '../../src/routes/shop/[slug]/$types';

function slugEvent(slug: string, search = ''): PageServerLoadEvent {
	const url = new URL(`http://localhost/shop/${slug}${search}`);
	return { params: { slug }, url } as PageServerLoadEvent;
}

describe('shop/[slug] load redirects', () => {
	it('loads the canonical mock slug without redirecting', async () => {
		const data = await load(slugEvent('garage-flag-tee'));
		if (!data) throw new Error('shop slug load returned void');
		expect(data.product.slug).toBe('garage-flag-tee');
	});

	it('301s a variant SKU URL to the public product slug', async () => {
		try {
			await load(slugEvent('AG-1-1', '?locale=en-US'));
			throw new Error('expected redirect');
		} catch (err) {
			expect(isRedirect(err)).toBe(true);
			if (!isRedirect(err)) return;
			expect(err.status).toBe(301);
			expect(err.location).toBe('/shop/garage-flag-tee?locale=en-US');
		}
	});
});
