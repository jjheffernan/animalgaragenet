import type { Brand, BuildThread, Video } from '#lib/types/domain.ts';
import type { Product } from '#lib/types/saleor.ts';
import { filterProductsByShopCategory, getCatalogKind, type ShopCategory } from './catalog-helpers';
import { getActiveDeals } from './mock/deals';
import { getAllCatalogProducts } from './mock/parts';
import { getGiftCardProducts, mockProducts } from './mock/products';

function catalogById(): Map<string, Product> {
	return new Map(getAllCatalogProducts().map((p) => [p.id, p]));
}

export function getCatalogProductById(id: string): Product | undefined {
	return catalogById().get(id);
}

export function filterShopProducts(category: ShopCategory): Product[] {
	return filterProductsByShopCategory(mockProducts, category, getGiftCardProducts());
}

export function getRelatedProducts(product: Product, count = 4): Product[] {
	const kind = getCatalogKind(product);
	const catalog = getAllCatalogProducts();
	return catalog.filter((p) => p.id !== product.id && getCatalogKind(p) === kind).slice(0, count);
}

export function getProductsForBuild(build: BuildThread): Product[] {
	const byId = catalogById();
	return build.linkedProductIds
		.map((id) => byId.get(id))
		.filter((p): p is Product => p !== undefined);
}

export function getProductsForBrand(brand: Brand): Product[] {
	const catalog = getAllCatalogProducts();
	return catalog.filter((p) => p.brand?.slug === brand.slug);
}

export function getProductsForVideo(video: Video): Product[] {
	const byId = catalogById();
	return video.linkedProductIds
		.map((id) => byId.get(id))
		.filter((p): p is Product => p !== undefined);
}

export function getDealProducts(): Product[] {
	const deals = getActiveDeals();
	if (deals.length === 0)
		return mockProducts.filter((p) => p.tags?.includes('clearance')).slice(0, 8);
	const ids = new Set(deals.flatMap((d) => d.productIds));
	return [...ids]
		.map((id) => getCatalogProductById(id))
		.filter((p): p is Product => p !== undefined);
}

export { getAllCatalogProducts };
