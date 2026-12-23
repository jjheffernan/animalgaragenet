import { describe, expect, it } from 'vitest';
import {
	COLLECTION_PRODUCTS_QUERY,
	PRODUCT_BY_SLUG_QUERY,
	PRODUCT_SEARCH_QUERY,
	PRODUCTS_QUERY
} from './queries';

const CATALOG_QUERIES = {
	PRODUCTS_QUERY,
	PRODUCT_BY_SLUG_QUERY,
	COLLECTION_PRODUCTS_QUERY,
	PRODUCT_SEARCH_QUERY
};

describe('Saleor catalog queries', () => {
	it('selects Product.variants as a list, not a connection', () => {
		for (const [name, query] of Object.entries(CATALOG_QUERIES)) {
			expect(query, name).toMatch(/\bvariants\s*\{/);
			expect(query, name).not.toMatch(/\bvariants\s*\(/);
			expect(query, name).not.toMatch(/\bvariants\s*\{[\s\S]*?\bedges\b/);
		}
	});
});
