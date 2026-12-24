import { productMatchesPublicIdentifier } from '#lib/data/catalog-helpers.ts';
import { config } from '#lib/config/env.ts';
import type { Product } from '#lib/types/saleor.ts';
import { resolveChannelForLocale } from '#lib/server/saleor/channels.ts';
import { saleorFetch } from '#lib/server/saleor/client.ts';
import {
	mapProduct,
	mapProductListNode,
	type SaleorProductDetailNode,
	type SaleorProductListNode
} from '#lib/server/saleor/mappers.ts';
import { PRODUCT_BY_SLUG_QUERY, PRODUCTS_QUERY } from '#lib/server/saleor/queries.ts';

async function fetchSaleorProductBySlug(slug: string, locale: string): Promise<Product | null> {
	const channel = await resolveChannelForLocale(locale);
	const result = await saleorFetch<{ product: SaleorProductDetailNode | null }>(
		PRODUCT_BY_SLUG_QUERY,
		{ slug, channel }
	);

	if (result.errors?.length) {
		throw new Error(result.errors[0]?.message ?? 'Saleor product query failed');
	}

	return result.data?.product ? mapProduct(result.data.product) : null;
}

async function listSaleorProducts(locale: string): Promise<Product[]> {
	const channel = await resolveChannelForLocale(locale);
	const result = await saleorFetch<{
		products: { edges: { node: SaleorProductListNode }[] };
	}>(PRODUCTS_QUERY, { channel, first: 100 });

	if (result.errors?.length || !result.data) {
		throw new Error(result.errors?.[0]?.message ?? 'Saleor products query failed');
	}

	return result.data.products.edges.map(({ node }) => mapProductListNode(node));
}

/**
 * Resolve a storefront product identifier to a Saleor product.
 *
 * Accepts the canonical public slug, the Saleor slug, or a variant SKU so old
 * internal-SKU URLs keep working after the public slug is renamed.
 */
export async function resolveSaleorProduct(
	identifier: string,
	locale: string = config.defaultLocale
): Promise<Product | null> {
	const bySlug = await fetchSaleorProductBySlug(identifier, locale);
	if (bySlug) return bySlug;

	const match = (await listSaleorProducts(locale)).find((product) =>
		productMatchesPublicIdentifier(product, identifier)
	);
	if (!match) return null;
	if (match.slug === identifier) return match;

	return (await fetchSaleorProductBySlug(match.slug, locale)) ?? match;
}

export function findProductByPublicIdentifier(
	products: Product[],
	identifier: string
): Product | undefined {
	return products.find((product) => productMatchesPublicIdentifier(product, identifier));
}
