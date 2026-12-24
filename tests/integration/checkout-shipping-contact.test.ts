import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as saveShipping } from '../../src/routes/checkout/shipping/+server';
import type { RequestEvent } from '../../src/routes/checkout/shipping/$types';

vi.mock('#lib/server/saleor/checkout-route-helpers.ts', () => ({
	requireSaleorEnabled: vi.fn(() => null)
}));

vi.mock('#lib/server/saleor/checkout.ts', async () => {
	const actual = await vi.importActual<typeof import('#lib/server/saleor/checkout.ts')>(
		'#lib/server/saleor/checkout.ts'
	);
	return {
		...actual,
		bindCheckoutToSession: vi.fn(),
		updateCheckoutEmail: vi.fn(),
		updateShippingAddress: vi.fn(),
		updateBillingAddress: vi.fn(),
		updateDeliveryMethod: vi.fn()
	};
});

import {
	bindCheckoutToSession,
	updateBillingAddress,
	updateCheckoutEmail,
	updateShippingAddress
} from '#lib/server/saleor/checkout.ts';

const address = {
	firstName: 'Alex',
	lastName: 'Driver',
	streetAddress1: '123 Garage Ln',
	city: 'Austin',
	countryArea: 'TX',
	postalCode: '78701',
	country: 'US'
};

const shippingSnapshot = {
	id: 'chk-1',
	subtotal: { amount: 59.98, currency: 'USD' },
	shippingPrice: null,
	total: { amount: 59.98, currency: 'USD' },
	shippingMethods: [],
	selectedShippingMethodId: null,
	paymentGateways: [],
	email: 'guest@example.com',
	isShippingRequired: true,
	shippingAddress: address,
	billingAddressSet: true
};

function shippingEvent(body: unknown, session: { id: string; email: string } | null): RequestEvent {
	const request = new Request('http://localhost/checkout/shipping', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body)
	});
	return {
		request,
		cookies: {},
		locals: { session }
	} as unknown as RequestEvent;
}

describe('POST /checkout/shipping contact + billing', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(bindCheckoutToSession).mockResolvedValue('chk-1');
		vi.mocked(updateCheckoutEmail).mockResolvedValue(true);
		vi.mocked(updateShippingAddress).mockResolvedValue({ ok: true, data: shippingSnapshot });
		vi.mocked(updateBillingAddress).mockResolvedValue({ ok: true, data: shippingSnapshot });
	});

	it('requires a guest email and copies shipping into billing', async () => {
		const missing = await saveShipping(shippingEvent({ address }, null));
		expect(missing.status).toBe(400);

		const response = await saveShipping(
			shippingEvent({ email: 'guest@example.com', address }, null)
		);
		const payload = await response.json();

		expect(response.status).toBe(200);
		expect(updateCheckoutEmail).toHaveBeenCalledWith('chk-1', 'guest@example.com');
		expect(updateShippingAddress).toHaveBeenCalledWith('chk-1', address);
		expect(updateBillingAddress).toHaveBeenCalledWith('chk-1', address);
		expect(payload.shipping.id).toBeUndefined();
		expect(payload.shipping.email).toBe('guest@example.com');
	});

	it('uses the signed-in session email instead of a client override', async () => {
		const response = await saveShipping(
			shippingEvent(
				{ email: 'other@example.com', address },
				{ id: 'user-a', email: 'a@example.com' }
			)
		);

		expect(response.status).toBe(200);
		expect(updateCheckoutEmail).toHaveBeenCalledWith('chk-1', 'a@example.com');
	});
});
