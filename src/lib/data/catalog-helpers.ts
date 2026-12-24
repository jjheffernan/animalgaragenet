import type { Product } from '#lib/types/saleor.ts';

export type CatalogKind = 'MERCH' | 'PARTS';

export const CATALOG_KIND_LABELS: Record<CatalogKind, string> = {
	MERCH: 'Merch',
	PARTS: 'Part'
};

export function getCatalogKind(product: Product): CatalogKind {
	return product.productType === 'PART' ? 'PARTS' : 'MERCH';
}

export function isPartProduct(product: Product): boolean {
	return product.productType === 'PART';
}

export function isMerchProduct(product: Product): boolean {
	return product.productType !== 'PART';
}

/** Canonical storefront slug: metadata `publicSlug` when set, otherwise Saleor `slug`. */
export function getPublicProductSlug(product: Pick<Product, 'slug' | 'publicSlug'>): string {
	return product.publicSlug?.trim() || product.slug;
}

/** True when `identifier` is the Saleor slug, public slug, or a variant SKU (case-insensitive). */
export function productMatchesPublicIdentifier(
	product: Pick<Product, 'slug' | 'publicSlug' | 'variants'>,
	identifier: string
): boolean {
	const needle = identifier.trim().toLowerCase();
	if (!needle) return false;
	if (product.slug.toLowerCase() === needle) return true;
	if (getPublicProductSlug(product).toLowerCase() === needle) return true;
	return product.variants.some((variant) => variant.sku.toLowerCase() === needle);
}

export function getProductPath(product: Product): string {
	const slug = getPublicProductSlug(product);
	if (product.productType === 'PART') {
		const categorySlug = product.category?.slug ?? 'parts';
		return `/parts/${categorySlug}/${slug}`;
	}
	return `/shop/${slug}`;
}

/** First purchasable variant for quick-add from listing cards (Saleor + mock). */
export function getDefaultVariantId(product: Product): string | undefined {
	return product.variants[0]?.id;
}

export function filterByCatalogKind(products: Product[], kind: CatalogKind): Product[] {
	return products.filter((p) => getCatalogKind(p) === kind);
}

export const SHOP_CATEGORIES = [
	'ALL',
	'TEES',
	'SWEATSHIRTS',
	'JACKETS',
	'HEADWEAR',
	'ACCESSORIES',
	'HOME',
	'AUTO',
	'GIFT CARDS'
] as const;

export type ShopCategory = (typeof SHOP_CATEGORIES)[number];

/** Mock shop filter hierarchy — parent group labels for ribbon grouping. */
export const SHOP_CATEGORY_GROUPS: Record<Exclude<ShopCategory, 'ALL'>, string> = {
	TEES: 'Apparel',
	SWEATSHIRTS: 'Apparel',
	JACKETS: 'Apparel',
	HEADWEAR: 'Apparel',
	ACCESSORIES: 'Lifestyle',
	HOME: 'Lifestyle',
	AUTO: 'Lifestyle',
	'GIFT CARDS': 'Gift Cards'
};

/** Resolve mock taxonomy group for a category label (e.g. `TEES` → `Apparel`). */
export function getShopCategoryGroup(label: string): string | undefined {
	if (label === 'ALL') return undefined;
	const normalized = label.toUpperCase() as Exclude<ShopCategory, 'ALL'>;
	return SHOP_CATEGORY_GROUPS[normalized];
}

export function filterProductsByShopCategory(
	products: Product[],
	category: ShopCategory,
	giftCardProducts?: Product[]
): Product[] {
	const giftCards = giftCardProducts ?? products.filter((p) => p.productType === 'GIFT_CARD');
	const all = products;
	if (category === 'ALL') return all;
	if (category === 'GIFT CARDS') return giftCards;
	if (category === 'HEADWEAR') return all.filter((p) => p.category?.slug === 'headwear');
	if (category === 'ACCESSORIES')
		return all.filter((p) => ['accessories', 'stickers'].includes(p.category?.slug ?? ''));
	if (category === 'HOME')
		return all.filter((p) => ['posters', 'home', 'accessories'].includes(p.category?.slug ?? ''));
	if (category === 'TEES')
		return all.filter(
			(p) => p.name.toLowerCase().includes('tee') || p.category?.slug === 'apparel'
		);
	if (category === 'SWEATSHIRTS')
		return all.filter(
			(p) =>
				p.name.toLowerCase().includes('hoodie') ||
				p.name.toLowerCase().includes('sweat') ||
				p.name.toLowerCase().includes('crew')
		);
	if (category === 'JACKETS') return all.filter((p) => p.name.toLowerCase().includes('jacket'));
	if (category === 'AUTO')
		return all.filter(
			(p) =>
				p.category?.slug === 'auto' ||
				p.tags?.includes('auto') ||
				p.name.toLowerCase().includes('air freshener') ||
				p.name.toLowerCase().includes('license')
		);
	return all;
}
