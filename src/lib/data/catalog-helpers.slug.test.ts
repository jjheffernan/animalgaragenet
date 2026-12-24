import { describe, expect, it } from 'vitest';
import { mockProducts } from './mock/products';
import { getPublicProductSlug, productMatchesPublicIdentifier } from './catalog-helpers';

describe('public product identifiers', () => {
	it('falls back to Saleor slug when publicSlug is unset', () => {
		expect(getPublicProductSlug(mockProducts[0])).toBe(mockProducts[0].slug);
	});

	it('matches Saleor slug, publicSlug, and variant SKU', () => {
		const product = {
			...mockProducts[0],
			slug: 'hh-00014',
			publicSlug: 'gymkhana-vinyl-stickers',
			variants: [{ ...mockProducts[0].variants[0], sku: 'HH-00014' }]
		};

		expect(productMatchesPublicIdentifier(product, 'hh-00014')).toBe(true);
		expect(productMatchesPublicIdentifier(product, 'gymkhana-vinyl-stickers')).toBe(true);
		expect(productMatchesPublicIdentifier(product, 'HH-00014')).toBe(true);
		expect(productMatchesPublicIdentifier(product, 'other')).toBe(false);
	});
});
