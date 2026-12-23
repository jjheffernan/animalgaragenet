import { isPartProduct } from '#lib/data/catalog-helpers.ts';
import {
	getPartBySlug as mockGetPartBySlug,
	getPartsByCategory as mockGetPartsByCategory,
	mockParts
} from '#lib/data/mock/parts.ts';
import {
	getPartCategoryBySlug as mockGetPartCategoryBySlug,
	mockPartCategories
} from '#lib/data/mock/part-categories.ts';
import { config } from '#lib/config/env.ts';
import type { PartCategory } from '#lib/types/domain.ts';
import type { Product } from '#lib/types/saleor.ts';
import { resolveChannelForLocale } from '#lib/server/saleor/channels.ts';
import { isSaleorEnabled, saleorFetch } from '#lib/server/saleor/client.ts';
import { withSaleorCatalog } from '#lib/server/catalog/fallback.ts';
import { isProductionSiteUrl } from '#lib/server/auth/local-dev.ts';
import {
	mapPartCategory,
	mapProduct,
	mapProductListNode,
	type SaleorCategoryTreeNode,
	type SaleorProductDetailNode,
	type SaleorProductListNode
} from '#lib/server/saleor/mappers.ts';
import {
	CATEGORIES_QUERY,
	PRODUCT_BY_SLUG_QUERY,
	PRODUCTS_QUERY
} from '#lib/server/saleor/queries.ts';

function findPartCategoryInTree(
	categories: PartCategory[],
	slug: string
): PartCategory | undefined {
	for (const cat of categories) {
		if (cat.slug === slug) return cat;
		const child = cat.children?.find((c) => c.slug === slug);
		if (child) return child;
	}
	return undefined;
}

async function fetchSaleorPartCategories(): Promise<PartCategory[]> {
	const result = await saleorFetch<{
		categories: { edges: { node: SaleorCategoryTreeNode }[] };
	}>(CATEGORIES_QUERY, { first: 50, level: 0 });

	if (result.errors?.length || !result.data) {
		throw new Error(result.errors?.[0]?.message ?? 'Saleor categories query failed');
	}

	return result.data.categories.edges.map(({ node }) => mapPartCategory(node));
}

/**
 * Curated parts navigation taxonomy — Saleor category tree when configured, mock fallback otherwise.
 */
export async function getPartCategoriesForNav(
	_locale: string = config.defaultLocale
): Promise<PartCategory[]> {
	return withSaleorCatalog(
		async () => {
			const categories = await fetchSaleorPartCategories();
			if (categories.length > 0 || isProductionSiteUrl()) return categories;
		},
		() => mockPartCategories
	);
}

export async function getPartCategoryBySlug(
	slug: string,
	locale: string = config.defaultLocale
): Promise<PartCategory | undefined> {
	const categories = await getPartCategoriesForNav(locale);
	const fromNav = findPartCategoryInTree(categories, slug);
	if (fromNav) return fromNav;

	if (!isSaleorEnabled() && !isProductionSiteUrl()) {
		return mockGetPartCategoryBySlug(slug);
	}

	return undefined;
}

/**
 * Parts catalog — single swap point for Saleor.
 *
 * Mock when `PUBLIC_SALEOR_API_URL` is unset; Saleor when set (falls back to mock on error).
 */
// @saleor-migration: intentional — catalog swap point; see docs/commerce/saleor.md#quick-migration
export async function getPartsProducts(locale: string = config.defaultLocale): Promise<Product[]> {
	return withSaleorCatalog(
		async () => {
			const channel = await resolveChannelForLocale(locale);
			const result = await saleorFetch<{
				products: { edges: { node: SaleorProductListNode }[] };
			}>(PRODUCTS_QUERY, { channel, first: 100 });

			if (result.errors?.length || !result.data) {
				throw new Error(result.errors?.[0]?.message ?? 'Saleor products query failed');
			}

			return result.data.products.edges
				.map(({ node }) => mapProductListNode(node))
				.filter(isPartProduct);
		},
		// @saleor-migration: intentional — mock fallback; see docs/commerce/saleor.md#quick-migration
		() => mockParts
	);
}

// @saleor-migration: intentional — catalog swap point; see docs/commerce/saleor.md#quick-migration
export async function getPartsByCategory(
	categorySlug: string,
	locale: string = config.defaultLocale
): Promise<Product[]> {
	if (isSaleorEnabled()) {
		const parts = await getPartsProducts(locale);
		return parts.filter((p) => p.category?.slug === categorySlug);
	}

	if (isProductionSiteUrl()) return [];
	return mockGetPartsByCategory(categorySlug);
}

// @saleor-migration: intentional — catalog swap point; see docs/commerce/saleor.md#quick-migration
export async function getPartBySlug(
	categorySlug: string,
	slug: string,
	locale: string = config.defaultLocale
): Promise<Product | null> {
	return withSaleorCatalog(
		async () => {
			const channel = await resolveChannelForLocale(locale);
			const result = await saleorFetch<{ product: SaleorProductDetailNode | null }>(
				PRODUCT_BY_SLUG_QUERY,
				{ slug, channel }
			);

			if (result.errors?.length) {
				throw new Error(result.errors[0]?.message ?? 'Saleor product query failed');
			}
			if (!result.data?.product) return null;

			const product = mapProduct(result.data.product);
			if (!isPartProduct(product)) return null;
			if (product.category?.slug !== categorySlug) return null;
			return product;
		},
		() => {
			const product = mockGetPartBySlug(slug);
			if (!product) return null;
			if (product.category?.slug !== categorySlug) return null;
			return product;
		}
	);
}
