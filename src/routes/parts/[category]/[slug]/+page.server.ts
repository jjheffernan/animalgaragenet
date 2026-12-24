import { config } from '#lib/config/env.ts';
import { getPublicProductSlug } from '#lib/data/catalog-helpers.ts';
import { getPartBySlug } from '#lib/server/catalog/parts.ts';
import { getRelatedCatalogProducts } from '#lib/server/catalog/related.ts';
import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, url }) => {
	const locale = url.searchParams.get('locale') ?? config.defaultLocale;
	const product = await getPartBySlug(params.category, params.slug, locale);
	if (!product) error(404, 'Part not found');

	const canonicalSlug = getPublicProductSlug(product);
	if (params.slug !== canonicalSlug) {
		const categorySlug = product.category?.slug ?? params.category;
		throw redirect(301, `/parts/${categorySlug}/${canonicalSlug}${url.search}`);
	}

	return {
		product,
		related: await getRelatedCatalogProducts(product, locale)
	};
};
