import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as processPayment } from '../../src/routes/checkout/payment/process/+server';
import { POST as initializePayment } from '../../src/routes/checkout/payment/initialize/+server';
import type { RequestEvent as ProcessEvent } from '../../src/routes/checkout/payment/process/$types';
import type { RequestEvent as InitializeEvent } from '../../src/routes/checkout/payment/initialize/$types';

vi.mock('#lib/server/saleor/checkout-route-helpers.ts', () => ({
	requireSaleorPaymentEnabled: vi.fn(() => null)
}));

vi.mock('#lib/server/saleor/checkout.ts', async () => {
	const actual = await vi.importActual<typeof import('#lib/server/saleor/checkout.ts')>(
		'#lib/server/saleor/checkout.ts'
	);
	return {
		...actual,
		bindCheckoutToSession: vi.fn(),
		getTransactionId: vi.fn(),
		getCheckoutShipping: vi.fn(),
		initializePaymentGateway: vi.fn(),
		initializeTransaction: vi.fn(),
		processTransaction: vi.fn(),
		recoverMissingCheckout: vi.fn(async () => false),
		setTransactionId: vi.fn()
	};
});

import {
	bindCheckoutToSession,
	getCheckoutShipping,
	getTransactionId,
	initializePaymentGateway,
	initializeTransaction,
	processTransaction
} from '#lib/server/saleor/checkout.ts';

function jsonRequest(url: string, body: unknown): Request {
	return new Request(url, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body)
	});
}

describe('checkout payment isolation', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('does not process a transaction id that is not bound to the session cookie', async () => {
		vi.mocked(bindCheckoutToSession).mockResolvedValue('chk-1');
		vi.mocked(getTransactionId).mockReturnValue('tx-owner');
		const response = await processPayment({
			request: jsonRequest('http://localhost/checkout/payment/process', {
				transactionId: 'tx-victim'
			}),
			cookies: {},
			locals: { session: null }
		} as unknown as ProcessEvent);

		expect(response.status).toBe(403);
		expect(processTransaction).not.toHaveBeenCalled();
	});

	it('charges the server checkout total rather than a client-supplied amount', async () => {
		vi.mocked(bindCheckoutToSession).mockResolvedValue('chk-1');
		vi.mocked(getCheckoutShipping).mockResolvedValue({
			checkout: {
				id: 'chk-1',
				lines: [
					{
						id: 'line-1',
						quantity: 1,
						variantId: 'variant-1',
						variantName: 'Medium',
						productId: 'product-1',
						productName: 'Tee',
						productSlug: 'tee',
						thumbnail: null,
						unitPrice: { amount: 59.98, currency: 'USD' },
						lineTotal: { amount: 59.98, currency: 'USD' }
					}
				],
				subtotal: { amount: 68.48, currency: 'USD' }
			},
			shipping: {
				id: 'chk-1',
				subtotal: { amount: 59.98, currency: 'USD' },
				shippingPrice: { amount: 8.5, currency: 'USD' },
				total: { amount: 68.48, currency: 'USD' },
				shippingMethods: [],
				selectedShippingMethodId: 'ship-1',
				paymentGateways: [{ id: 'saleor.app.payment.stripe', name: 'Stripe', currencies: ['USD'] }],
				email: 'guest@example.com',
				isShippingRequired: true,
				shippingAddress: {
					firstName: 'Alex',
					lastName: 'Driver',
					streetAddress1: '123 Garage Ln',
					city: 'Austin',
					countryArea: 'TX',
					postalCode: '78701',
					country: 'US'
				},
				billingAddressSet: true
			}
		});
		vi.mocked(initializePaymentGateway).mockResolvedValue({
			ok: true,
			data: { stripePublishableKey: 'pk_test' }
		});
		vi.mocked(initializeTransaction).mockResolvedValue({
			ok: true,
			data: { transactionId: 'tx-1', data: {}, eventType: null }
		});

		const response = await initializePayment({
			request: jsonRequest('http://localhost/checkout/payment/initialize', {
				amount: 0.01,
				startTransaction: true
			}),
			cookies: {},
			locals: { session: null }
		} as unknown as InitializeEvent);

		expect(response.status).toBe(200);
		expect(initializePaymentGateway).toHaveBeenCalledWith(
			'chk-1',
			'saleor.app.payment.stripe',
			68.48
		);
		expect(initializeTransaction).toHaveBeenCalledWith(
			'chk-1',
			'saleor.app.payment.stripe',
			68.48,
			undefined,
			expect.any(String)
		);
		const payload = await response.json();
		expect(payload.transactionId).toBeUndefined();
	});

	it('refuses payment initialize when checkout email is missing', async () => {
		vi.mocked(bindCheckoutToSession).mockResolvedValue('chk-1');
		vi.mocked(getCheckoutShipping).mockResolvedValue({
			checkout: {
				lines: [
					{
						id: 'line-1',
						quantity: 1,
						variantId: 'variant-1',
						variantName: 'Medium',
						productId: 'product-1',
						productName: 'Tee',
						productSlug: 'tee',
						thumbnail: null,
						unitPrice: { amount: 59.98, currency: 'USD' },
						lineTotal: { amount: 59.98, currency: 'USD' }
					}
				],
				subtotal: { amount: 59.98, currency: 'USD' }
			},
			shipping: {
				subtotal: { amount: 59.98, currency: 'USD' },
				shippingPrice: { amount: 8.5, currency: 'USD' },
				total: { amount: 68.48, currency: 'USD' },
				shippingMethods: [],
				selectedShippingMethodId: 'ship-1',
				paymentGateways: [{ id: 'saleor.app.payment.stripe', name: 'Stripe', currencies: ['USD'] }],
				email: null,
				isShippingRequired: true,
				shippingAddress: {
					firstName: 'Alex',
					lastName: 'Driver',
					streetAddress1: '123 Garage Ln',
					city: 'Austin',
					countryArea: 'TX',
					postalCode: '78701',
					country: 'US'
				},
				billingAddressSet: true
			}
		});

		const response = await initializePayment({
			request: jsonRequest('http://localhost/checkout/payment/initialize', {
				startTransaction: true
			}),
			cookies: {},
			locals: { session: null }
		} as unknown as InitializeEvent);

		expect(response.status).toBe(400);
		expect(initializePaymentGateway).not.toHaveBeenCalled();
		const payload = await response.json();
		expect(payload.code).toBe('EMAIL_REQUIRED');
	});
});
