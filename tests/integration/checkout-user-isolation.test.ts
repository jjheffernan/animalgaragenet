import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as addLine } from '../../src/routes/cart/checkout/+server';
import { PATCH as updateLine } from '../../src/routes/cart/checkout/+server';
import { POST as processPayment } from '../../src/routes/checkout/payment/process/+server';
import type { RequestEvent as CartEvent } from '../../src/routes/cart/checkout/$types';
import type { RequestEvent as ProcessEvent } from '../../src/routes/checkout/payment/process/$types';

vi.mock('#lib/server/saleor/client.ts', () => ({
	isSaleorEnabled: vi.fn(() => true),
	saleorFetch: vi.fn()
}));

vi.mock('#lib/server/saleor/checkout-route-helpers.ts', () => ({
	requireSaleorPaymentEnabled: vi.fn(() => null)
}));

vi.mock('#lib/server/saleor/channels.ts', () => ({
	resolveChannelForLocale: vi.fn(async () => 'us')
}));

import { saleorFetch } from '#lib/server/saleor/client.ts';
import {
	CHECKOUT_COOKIE,
	CHECKOUT_OWNER_COOKIE,
	TRANSACTION_COOKIE,
	setCheckoutId,
	setCheckoutOwner,
	setTransactionId
} from '#lib/server/saleor/checkout.ts';

const userA = {
	id: 'user-a',
	email: 'a@example.com',
	name: 'A',
	role: 'customer' as const
};
const userB = {
	id: 'user-b',
	email: 'b@example.com',
	name: 'B',
	role: 'customer' as const
};

const saleorCheckout = {
	id: 'chk-fresh',
	lines: [],
	totalPrice: { gross: { amount: 0, currency: 'USD' } }
};

function mockCookies(initial: Record<string, string> = {}) {
	const store = new Map(Object.entries(initial));
	return {
		get: (name: string) => store.get(name),
		set: (name: string, value: string) => {
			store.set(name, value);
		},
		delete: (name: string) => {
			store.delete(name);
		},
		getAll: () => [],
		serialize: () => ''
	};
}

function cartEvent(
	method: string,
	body: unknown,
	cookies: ReturnType<typeof mockCookies>,
	session: typeof userA | typeof userB | null
): CartEvent {
	const request = new Request('http://localhost/cart/checkout?locale=en-US', {
		method,
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(body)
	});
	return {
		request,
		cookies,
		url: new URL(request.url),
		locals: { session }
	} as unknown as CartEvent;
}

describe('checkout user isolation', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('starts a fresh checkout when a signed-in user posts to another email cart', async () => {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'chk-a');
		setCheckoutOwner(cookies as never, userB);

		vi.mocked(saleorFetch).mockImplementation(async (query: string) => {
			if (query.includes('CheckoutOwner')) {
				return { data: { checkout: { id: 'chk-a', email: userA.email } } };
			}
			if (query.includes('CheckoutCreate')) {
				return { data: { checkoutCreate: { checkout: saleorCheckout, errors: [] } } };
			}
			return {
				data: {
					checkoutLinesAdd: {
						checkout: { ...saleorCheckout, id: 'chk-fresh' },
						errors: []
					}
				}
			};
		});

		const response = await addLine(cartEvent('POST', { variantId: 'variant-1' }, cookies, userB));
		const payload = await response.json();

		expect(response.status).toBe(200);
		expect(payload.checkout.id).toBe('chk-fresh');
		expect(cookies.get(CHECKOUT_COOKIE)).toBe('chk-fresh');
		expect(cookies.get(CHECKOUT_OWNER_COOKIE)).toBe(userB.id);
		expect(saleorFetch).toHaveBeenCalledWith(expect.stringContaining('CheckoutCreate'), {
			input: { channel: 'us', lines: [], email: userB.email }
		});
		expect(saleorFetch).not.toHaveBeenCalledWith(
			expect.stringContaining('CheckoutLinesAdd'),
			expect.objectContaining({ id: 'chk-a' })
		);
	});

	it('refuses cart mutations against another user checkout', async () => {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'chk-a');
		setCheckoutOwner(cookies as never, userA);

		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkout: { id: 'chk-a', email: userA.email } }
		});

		const response = await updateLine(
			cartEvent('PATCH', { lineId: 'line-1', quantity: 2 }, cookies, userB)
		);

		expect(response.status).toBe(400);
		expect(cookies.get(CHECKOUT_COOKIE)).toBeUndefined();
		expect(saleorFetch).not.toHaveBeenCalledWith(
			expect.stringContaining('CheckoutLinesUpdate'),
			expect.anything()
		);
	});

	it('does not process payment after a user switch clears the transaction cookie', async () => {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'chk-a');
		setCheckoutOwner(cookies as never, userA);
		setTransactionId(cookies as never, 'tx-a');

		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkout: { id: 'chk-a', email: userA.email } }
		});

		const request = new Request('http://localhost/checkout/payment/process', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ transactionId: 'tx-a' })
		});

		const response = await processPayment({
			request,
			cookies,
			locals: { session: userB }
		} as unknown as ProcessEvent);

		expect(response.status).toBe(400);
		expect(cookies.get(TRANSACTION_COOKIE)).toBeUndefined();
		expect(saleorFetch).not.toHaveBeenCalledWith(
			expect.stringContaining('TransactionProcess'),
			expect.anything()
		);
	});
});
