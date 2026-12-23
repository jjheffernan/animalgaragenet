import { mockBrands } from '#lib/data/mock/brands.ts';
import { mockPopularModels } from '#lib/data/mock/popular-models.ts';
import type { Brand, PartCategory, PopularModel } from '#lib/types/domain.ts';
import { config } from '#lib/config/env.ts';
import { getPartCategoriesForNav } from '#lib/server/catalog/parts.ts';
import { mocksAllowed } from '#lib/server/mock-fallback-guard.ts';

export interface PartsNavData {
	categories: PartCategory[];
	brands: Brand[];
	popularModels: PopularModel[];
}

/** Shared parts navigation payload for the header mega menu and parts-page ribbon. */
export async function getPartsNavData(
	locale: string = config.defaultLocale
): Promise<PartsNavData> {
	const categories = await getPartCategoriesForNav(locale);

	const allowMock = mocksAllowed();
	return {
		categories,
		brands: allowMock ? mockBrands : [],
		popularModels: allowMock ? mockPopularModels : []
	};
}
