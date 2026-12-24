import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/saleor/client.ts', () => ({
	isSaleorEnabled: vi.fn(() => true),
	saleorFetch: vi.fn()
}));

vi.mock('#lib/server/saleor/channels.ts', () => ({
	resolveChannelForLocale: vi.fn(async () => 'animalgarage')
}));

import { saleorFetch } from '#lib/server/saleor/client.ts';
import { resolveSaleorProduct } from './product-lookup';

const stickerDetail = {
	id: 'UHJvZHVjdDox',
	name: 'AnimalGarage Gymkhana Vinyl Stickers',
	slug: 'hh-00014',
	description: 'Stickers',
	thumbnail: { url: 'https://example.com/sticker.jpg', alt: 'Stickers' },
	pricing: {
		priceRange: {
			start: { gross: { amount: 4.99, currency: 'USD' } },
			stop: { gross: { amount: 11.99, currency: 'USD' } }
		}
	},
	category: { id: 'cat-1', name: 'Apparel and Decals', slug: 'apparel-and-decals' },
	variants: [
		{
			id: 'var-1',
			name: 'Single Censor-Bar',
			sku: 'HH-00014',
			pricing: { price: { gross: { amount: 4.99, currency: 'USD' } } }
		},
		{
			id: 'var-2',
			name: 'Gymkhana 3-Pack',
			sku: 'HH-00014-3PACK',
			pricing: { price: { gross: { amount: 11.99, currency: 'USD' } } }
		}
	],
	isAvailableForPurchase: true,
	metadata: [{ key: 'publicSlug', value: 'gymkhana-vinyl-stickers' }],
	attributes: [],
	media: []
};

const renamedDetail = { ...stickerDetail, slug: 'gymkhana-vinyl-stickers', metadata: [] };

describe('resolveSaleorProduct', () => {
	beforeEach(() => {
		vi.mocked(saleorFetch).mockReset();
	});

	afterEach(() => {
		vi.clearAllMocks();
	});

	it('returns the product when the Saleor slug matches', async () => {
		vi.mocked(saleorFetch).mockResolvedValueOnce({ data: { product: stickerDetail } });

		const product = await resolveSaleorProduct('hh-00014');
		expect(product?.slug).toBe('hh-00014');
		expect(product?.publicSlug).toBe('gymkhana-vinyl-stickers');
		expect(saleorFetch).toHaveBeenCalledTimes(1);
	});

	it('resolves metadata publicSlug after a Saleor slug miss', async () => {
		vi.mocked(saleorFetch)
			.mockResolvedValueOnce({ data: { product: null } })
			.mockResolvedValueOnce({
				data: { products: { edges: [{ node: stickerDetail }] } }
			})
			.mockResolvedValueOnce({ data: { product: stickerDetail } });

		const product = await resolveSaleorProduct('gymkhana-vinyl-stickers');
		expect(product?.id).toBe('UHJvZHVjdDox');
		expect(product?.publicSlug).toBe('gymkhana-vinyl-stickers');
	});

	it('resolves a variant SKU after the Saleor slug is renamed', async () => {
		vi.mocked(saleorFetch)
			.mockResolvedValueOnce({ data: { product: null } })
			.mockResolvedValueOnce({
				data: { products: { edges: [{ node: renamedDetail }] } }
			})
			.mockResolvedValueOnce({ data: { product: renamedDetail } });

		const product = await resolveSaleorProduct('HH-00014');
		expect(product?.slug).toBe('gymkhana-vinyl-stickers');
		expect(product?.variants[0]?.sku).toBe('HH-00014');
	});

	it('returns null when no slug, publicSlug, or SKU matches', async () => {
		vi.mocked(saleorFetch)
			.mockResolvedValueOnce({ data: { product: null } })
			.mockResolvedValueOnce({ data: { products: { edges: [] } } });

		await expect(resolveSaleorProduct('missing-product')).resolves.toBeNull();
	});
});
