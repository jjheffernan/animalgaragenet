import { mockBrands } from '#lib/data/mock/brands.ts';
import { paginateFromUrl } from '#lib/pagination.ts';
import { mocksAllowed } from '#lib/server/mock-fallback-guard.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const brands = mocksAllowed() ? mockBrands : [];
	const { items, pagination } = paginateFromUrl(url, brands);
	return { brands: items, pagination };
};
