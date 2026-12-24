import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	CHECKOUT_COOKIE,
	CHECKOUT_OWNER_COOKIE,
	GUEST_CHECKOUT_OWNER,
	TRANSACTION_COOKIE,
	addCheckoutLine,
	bindCheckoutToSession,
	clearCheckoutId,
	checkoutPaymentBlocker,
	completeCheckout,
	createCheckout,
	finishPaidCheckout,
	getCheckoutId,
	getCheckoutLines,
	getCheckoutOwner,
	getCheckoutShipping,
	getTransactionId,
	initializePaymentGateway,
	initializeTransaction,
	isPaymentAppConfigured,
	isSuccessfulPaymentEvent,
	parseCheckoutEmail,
	paymentGatewayUnavailablePayload,
	PAYMENT_APP_OPS_HINT,
	PAYMENT_GATEWAY_UNAVAILABLE_CODE,
	processTransaction,
	setCheckoutId,
	setCheckoutOwner,
	setTransactionId,
	checkoutCookieOptions,
	resolveBoundTransactionId,
	stripeReturnDataFromUrl,
	syncCheckoutSessionCookies,
	toPublicCheckout,
	updateBillingAddress,
	updateCheckoutEmail,
	updateDeliveryMethod,
	updateShippingAddress
} from './checkout';
import {
	readStripeClientSecret,
	readStripePublishableKey,
	stripeAmountFromMajor
} from '#lib/client/checkout/stripe-elements.ts';

vi.mock('./client', () => ({
	isSaleorEnabled: vi.fn(() => true),
	saleorFetch: vi.fn()
}));

vi.mock('./channels', () => ({
	getChannelForLocale: vi.fn(() => 'us'),
	resolveChannelForLocale: vi.fn(async () => 'us')
}));

import { isSaleorEnabled, saleorFetch } from './client';

const saleorCheckoutFixture = {
	id: 'checkout-1',
	lines: [
		{
			id: 'line-1',
			quantity: 2,
			variant: {
				id: 'variant-1',
				name: 'Medium',
				pricing: { price: { gross: { amount: 29.99, currency: 'USD' } } },
				product: {
					id: 'product-1',
					name: 'Garage Flag Tee',
					slug: 'garage-flag-tee',
					thumbnail: { url: 'https://cdn.example.com/tee.jpg', alt: 'Tee' }
				}
			},
			totalPrice: { gross: { amount: 59.98, currency: 'USD' } }
		}
	],
	totalPrice: { gross: { amount: 59.98, currency: 'USD' } }
};

const saleorAddressFixture = {
	firstName: 'Alex',
	lastName: 'Driver',
	streetAddress1: '123 Garage Ln',
	city: 'Austin',
	countryArea: 'TX',
	postalCode: '78701',
	country: { code: 'US' }
};

const saleorShippingFixture = {
	...saleorCheckoutFixture,
	email: 'guest@example.com',
	isShippingRequired: true,
	shippingAddress: saleorAddressFixture,
	billingAddress: saleorAddressFixture,
	shippingPrice: { gross: { amount: 8.5, currency: 'USD' } },
	deliveryMethod: { id: 'ship-1', name: 'Standard' },
	availableShippingMethods: [
		{ id: 'ship-1', name: 'Standard', price: { amount: 8.5, currency: 'USD' } }
	],
	availablePaymentGateways: [
		{ id: 'saleor.app.payment.stripe', name: 'Stripe', currencies: ['USD'] }
	]
};

const shippingAddress = {
	firstName: 'Alex',
	lastName: 'Driver',
	streetAddress1: '123 Garage Ln',
	city: 'Austin',
	countryArea: 'TX',
	postalCode: '78701',
	country: 'US'
};

function mockCookies() {
	const store = new Map<string, string>();
	return {
		get: (name: string) => store.get(name),
		set: (name: string, value: string) => {
			store.set(name, value);
		},
		delete: (name: string) => {
			store.delete(name);
		}
	};
}

describe('payment app ops helpers', () => {
	it('builds structured payload for missing Payment App', () => {
		const payload = paymentGatewayUnavailablePayload();
		expect(payload.code).toBe(PAYMENT_GATEWAY_UNAVAILABLE_CODE);
		expect(payload.hint).toBe(PAYMENT_APP_OPS_HINT);
		expect(payload.error).toContain('Payment gateway not available');
	});

	it('isPaymentAppConfigured reflects gateway list', () => {
		expect(
			isPaymentAppConfigured({
				id: 'checkout-1',
				subtotal: { amount: 10, currency: 'USD' },
				shippingPrice: null,
				total: { amount: 10, currency: 'USD' },
				shippingMethods: [],
				selectedShippingMethodId: null,
				paymentGateways: [],
				email: null,
				isShippingRequired: true,
				shippingAddress: null,
				billingAddressSet: false
			})
		).toBe(false);
		expect(
			isPaymentAppConfigured({
				id: 'checkout-1',
				subtotal: { amount: 10, currency: 'USD' },
				shippingPrice: null,
				total: { amount: 10, currency: 'USD' },
				shippingMethods: [],
				selectedShippingMethodId: null,
				paymentGateways: [{ id: 'saleor.app.payment.stripe', name: 'Stripe', currencies: ['USD'] }],
				email: null,
				isShippingRequired: true,
				shippingAddress: null,
				billingAddressSet: false
			})
		).toBe(true);
	});
});

describe('checkout cookie helpers', () => {
	it('stores and clears checkout id in cookies', () => {
		const cookies = mockCookies();

		expect(getCheckoutId(cookies as never)).toBeUndefined();

		setCheckoutId(cookies as never, 'checkout-abc');
		expect(getCheckoutId(cookies as never)).toBe('checkout-abc');
		expect(cookies.get(CHECKOUT_COOKIE)).toBe('checkout-abc');

		clearCheckoutId(cookies as never);
		expect(getCheckoutId(cookies as never)).toBeUndefined();
	});

	it('sets httpOnly SameSite=Lax checkout cookies', () => {
		const options = checkoutCookieOptions(60);
		expect(options.httpOnly).toBe(true);
		expect(options.sameSite).toBe('lax');
		expect(options.path).toBe('/');
		expect(options.secure).toBe(!import.meta.env.DEV);
	});
});

const userA = { id: 'user-a', email: 'a@example.com' };
const userB = { id: 'user-b', email: 'b@example.com' };

describe('syncCheckoutSessionCookies', () => {
	it('keeps a guest checkout on a guest session', () => {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'chk-guest');
		setCheckoutOwner(cookies as never, null);

		syncCheckoutSessionCookies(cookies as never, null);

		expect(getCheckoutId(cookies as never)).toBe('chk-guest');
		expect(getCheckoutOwner(cookies as never)).toBe(GUEST_CHECKOUT_OWNER);
	});

	it('claims a guest checkout when a user signs in', () => {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'chk-guest');
		setCheckoutOwner(cookies as never, null);

		syncCheckoutSessionCookies(cookies as never, userA);

		expect(getCheckoutId(cookies as never)).toBe('chk-guest');
		expect(getCheckoutOwner(cookies as never)).toBe(userA.id);
	});

	it('clears checkout and transaction cookies on logout', () => {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'chk-a');
		setCheckoutOwner(cookies as never, userA);
		setTransactionId(cookies as never, 'tx-a');

		syncCheckoutSessionCookies(cookies as never, null);

		expect(getCheckoutId(cookies as never)).toBeUndefined();
		expect(getCheckoutOwner(cookies as never)).toBeUndefined();
		expect(getTransactionId(cookies as never)).toBeUndefined();
		expect(cookies.get(CHECKOUT_COOKIE)).toBeUndefined();
		expect(cookies.get(TRANSACTION_COOKIE)).toBeUndefined();
	});

	it('clears user A checkout when user B signs in', () => {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'chk-a');
		setCheckoutOwner(cookies as never, userA);
		setTransactionId(cookies as never, 'tx-a');

		syncCheckoutSessionCookies(cookies as never, userB);

		expect(getCheckoutId(cookies as never)).toBeUndefined();
		expect(getTransactionId(cookies as never)).toBeUndefined();
		expect(cookies.get(CHECKOUT_OWNER_COOKIE)).toBeUndefined();
	});
});

describe('bindCheckoutToSession', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('lets a guest keep a cookie checkout without writing email', async () => {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'chk-guest');
		setCheckoutOwner(cookies as never, null);
		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkout: { id: 'chk-guest', email: null } }
		});

		expect(await bindCheckoutToSession(cookies as never, null)).toBe('chk-guest');
		expect(saleorFetch).toHaveBeenCalledWith(expect.stringContaining('CheckoutOwner'), {
			id: 'chk-guest'
		});
		expect(saleorFetch).not.toHaveBeenCalledWith(
			expect.stringContaining('CheckoutEmailUpdate'),
			expect.anything()
		);
	});

	it('clears a stale guest checkout cookie when Saleor returns null', async () => {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'chk-expired');
		setCheckoutOwner(cookies as never, null);
		setTransactionId(cookies as never, 'tx-expired');
		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkout: null }
		});

		expect(await bindCheckoutToSession(cookies as never, null)).toBeUndefined();
		expect(getCheckoutId(cookies as never)).toBeUndefined();
		expect(getTransactionId(cookies as never)).toBeUndefined();
	});

	it('attaches the signed-in email when the checkout has none', async () => {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'checkout-1');
		vi.mocked(saleorFetch).mockImplementation(async (query: string) => {
			if (query.includes('CheckoutOwner')) {
				return { data: { checkout: { id: 'checkout-1', email: null } } };
			}
			return {
				data: {
					checkoutEmailUpdate: {
						checkout: { id: 'checkout-1', email: userA.email },
						errors: []
					}
				}
			};
		});

		expect(await bindCheckoutToSession(cookies as never, userA)).toBe('checkout-1');
		expect(getCheckoutOwner(cookies as never)).toBe(userA.id);
		expect(saleorFetch).toHaveBeenCalledWith(expect.stringContaining('CheckoutEmailUpdate'), {
			id: 'checkout-1',
			email: userA.email
		});
	});

	it('refuses a signed-in user operating another email checkout and clears cookies', async () => {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'checkout-1');
		setCheckoutOwner(cookies as never, userB);
		setTransactionId(cookies as never, 'tx-a');
		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkout: { id: 'checkout-1', email: userA.email } }
		});

		expect(await bindCheckoutToSession(cookies as never, userB)).toBeUndefined();
		expect(getCheckoutId(cookies as never)).toBeUndefined();
		expect(getTransactionId(cookies as never)).toBeUndefined();
	});
});

describe('updateCheckoutEmail', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('returns true when Saleor accepts the email', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: {
				checkoutEmailUpdate: { checkout: { id: 'checkout-1', email: userA.email }, errors: [] }
			}
		});

		expect(await updateCheckoutEmail('checkout-1', userA.email)).toBe(true);
	});
});

describe('resolveBoundTransactionId', () => {
	it('uses the cookie transaction id', () => {
		expect(resolveBoundTransactionId('tx-cookie', undefined)).toEqual({
			ok: true,
			transactionId: 'tx-cookie'
		});
	});

	it('rejects a body transaction id that does not match the cookie', () => {
		expect(resolveBoundTransactionId('tx-cookie', 'tx-other')).toMatchObject({
			ok: false,
			status: 403,
			code: 'TRANSACTION_MISMATCH'
		});
	});

	it('rejects a body transaction id when the cookie is missing', () => {
		expect(resolveBoundTransactionId(undefined, 'tx-stolen')).toMatchObject({
			ok: false,
			status: 400,
			code: 'NO_TRANSACTION'
		});
	});
});

describe('createCheckout', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('returns null when Saleor is disabled', async () => {
		vi.mocked(isSaleorEnabled).mockReturnValue(false);

		expect(await createCheckout()).toBeNull();
		expect(saleorFetch).not.toHaveBeenCalled();
	});

	it('returns checkout id from Saleor response', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkoutCreate: { checkout: saleorCheckoutFixture, errors: [] } }
		});

		expect(await createCheckout('us')).toBe('checkout-1');
	});

	it('writes the signed-in email onto a new checkout', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkoutCreate: { checkout: saleorCheckoutFixture, errors: [] } }
		});

		expect(await createCheckout('us', 'a@example.com')).toBe('checkout-1');
		expect(saleorFetch).toHaveBeenCalledWith(expect.stringContaining('CheckoutCreate'), {
			input: { channel: 'us', lines: [], email: 'a@example.com' }
		});
	});

	it('returns null when Saleor reports errors', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkoutCreate: { checkout: null, errors: [{ message: 'Channel not found' }] } }
		});

		expect(await createCheckout()).toBeNull();
	});
});

describe('addCheckoutLine', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('maps Saleor checkout lines to display shape', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkoutLinesAdd: { checkout: saleorCheckoutFixture, errors: [] } }
		});

		const checkout = await addCheckoutLine('checkout-1', 'variant-1', 2);

		expect(checkout).toMatchObject({
			id: 'checkout-1',
			subtotal: { amount: 59.98, currency: 'USD' },
			lines: [
				{
					variantId: 'variant-1',
					productSlug: 'garage-flag-tee',
					quantity: 2,
					lineTotal: { amount: 59.98, currency: 'USD' }
				}
			]
		});
	});

	it('returns null when line add fails', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			errors: [{ message: 'Network error' }]
		});

		expect(await addCheckoutLine('checkout-1', 'variant-1', 1)).toBeNull();
	});
});

describe('getCheckoutLines', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('returns mapped checkout for valid id', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkout: saleorCheckoutFixture }
		});

		const checkout = await getCheckoutLines('checkout-1');
		expect(checkout?.lines).toHaveLength(1);
	});

	it('returns null when checkout is missing', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkout: null }
		});

		expect(await getCheckoutLines('missing')).toBeNull();
	});
});

describe('updateShippingAddress', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('returns error when Saleor is disabled', async () => {
		vi.mocked(isSaleorEnabled).mockReturnValue(false);
		const result = await updateShippingAddress('checkout-1', shippingAddress);
		expect(result).toEqual({ ok: false, error: 'Saleor not configured' });
	});

	it('maps available shipping methods', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: {
				checkoutShippingAddressUpdate: {
					checkout: {
						...saleorShippingFixture,
						deliveryMethod: null,
						availablePaymentGateways: []
					},
					errors: []
				}
			}
		});

		const result = await updateShippingAddress('checkout-1', shippingAddress);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.data.shippingMethods).toHaveLength(1);
		expect(result.data.shippingMethods[0]?.id).toBe('ship-1');
	});
});

describe('updateDeliveryMethod', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('exposes payment gateways after delivery method is set', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: {
				checkoutDeliveryMethodUpdate: { checkout: saleorShippingFixture, errors: [] }
			}
		});

		const result = await updateDeliveryMethod('checkout-1', 'ship-1');
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.data.selectedShippingMethodId).toBe('ship-1');
		expect(result.data.paymentGateways[0]?.id).toBe('saleor.app.payment.stripe');
	});
});

describe('getCheckoutShipping', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('returns checkout lines and shipping snapshot', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: { checkout: saleorShippingFixture }
		});

		const snapshot = await getCheckoutShipping('checkout-1');
		expect(snapshot?.checkout.lines).toHaveLength(1);
		expect(snapshot?.shipping.paymentGateways).toHaveLength(1);
		expect(snapshot?.shipping.email).toBe('guest@example.com');
		expect(snapshot?.shipping.billingAddressSet).toBe(true);
	});
});

describe('initializePaymentGateway', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('returns gateway config data when Payment App is live', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: {
				paymentGatewayInitialize: {
					gatewayConfigs: [
						{
							id: 'saleor.app.payment.stripe',
							data: { stripePublishableKey: 'pk_test_123' },
							errors: []
						}
					],
					errors: []
				}
			}
		});

		const result = await initializePaymentGateway('checkout-1', 'saleor.app.payment.stripe', 59.98);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.data).toMatchObject({ stripePublishableKey: 'pk_test_123' });
	});

	it('returns structured error when gateway config is missing', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: {
				paymentGatewayInitialize: {
					gatewayConfigs: [],
					errors: []
				}
			}
		});

		const result = await initializePaymentGateway('checkout-1', 'saleor.app.payment.stripe');
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.error).toContain('Payment gateway not available');
	});
});

describe('completeCheckout', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('returns order id on success', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: {
				checkoutComplete: {
					order: { id: 'order-99' },
					errors: []
				}
			}
		});

		const result = await completeCheckout('checkout-1');
		expect(result).toEqual({ ok: true, data: { orderId: 'order-99' } });
	});
});

describe('initializeTransaction', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('returns transaction id and client secret data', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: {
				transactionInitialize: {
					transaction: { id: 'tx-1' },
					transactionEvent: { type: 'CHARGE_ACTION_REQUIRED' },
					data: { stripeClientSecret: 'pi_secret_123' },
					errors: []
				}
			}
		});

		const result = await initializeTransaction(
			'checkout-1',
			'saleor.app.payment.stripe',
			68.48,
			{},
			'idempotency-1'
		);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.data.transactionId).toBe('tx-1');
		expect(result.data.eventType).toBe('CHARGE_ACTION_REQUIRED');
		expect(readStripeClientSecret(result.data.data)).toBe('pi_secret_123');
	});
});

describe('processTransaction', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('returns event type after 3DS redirect sync', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: {
				transactionProcess: {
					transactionEvent: { type: 'CHARGE_SUCCESS' },
					data: {},
					errors: []
				}
			}
		});

		const result = await processTransaction('tx-1', { paymentIntentId: 'pi_abc' });
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.data.eventType).toBe('CHARGE_SUCCESS');
	});
});

describe('stripeReturnDataFromUrl', () => {
	it('maps Stripe redirect query params', () => {
		const params = new URLSearchParams({
			payment_intent: 'pi_abc',
			payment_intent_client_secret: 'pi_secret',
			redirect_status: 'succeeded'
		});

		expect(stripeReturnDataFromUrl(params)).toEqual({
			paymentIntentId: 'pi_abc',
			paymentIntentClientSecret: 'pi_secret',
			redirectStatus: 'succeeded'
		});
	});

	it('returns undefined when payment_intent is missing', () => {
		expect(stripeReturnDataFromUrl(new URLSearchParams())).toBeUndefined();
	});
});

describe('readStripePublishableKey', () => {
	it('extracts publishable key from gateway config', () => {
		expect(readStripePublishableKey({ stripePublishableKey: 'pk_test_123' })).toBe('pk_test_123');
		expect(readStripePublishableKey({})).toBeNull();
	});
});

describe('payment app gate helpers', () => {
	it('isPaymentAppConfigured reflects available gateways', () => {
		expect(isPaymentAppConfigured(null)).toBe(false);
		expect(
			isPaymentAppConfigured({
				id: 'chk-1',
				subtotal: { amount: 10, currency: 'USD' },
				shippingPrice: null,
				total: { amount: 10, currency: 'USD' },
				shippingMethods: [],
				selectedShippingMethodId: null,
				paymentGateways: [],
				email: null,
				isShippingRequired: true,
				shippingAddress: null,
				billingAddressSet: false
			})
		).toBe(false);
		expect(
			isPaymentAppConfigured({
				id: 'chk-2',
				subtotal: { amount: 10, currency: 'USD' },
				shippingPrice: null,
				total: { amount: 10, currency: 'USD' },
				shippingMethods: [],
				selectedShippingMethodId: null,
				paymentGateways: [{ id: 'saleor.app.payment.stripe', name: 'Stripe', currencies: ['USD'] }],
				email: null,
				isShippingRequired: true,
				shippingAddress: null,
				billingAddressSet: false
			})
		).toBe(true);
	});

	it('paymentGatewayUnavailablePayload includes ops hint without Stripe env', () => {
		const payload = paymentGatewayUnavailablePayload();
		expect(payload.code).toBe(PAYMENT_GATEWAY_UNAVAILABLE_CODE);
		expect(payload.hint).toBe(PAYMENT_APP_OPS_HINT);
		expect(payload.hint).not.toContain('STRIPE_');
	});
});

describe('checkout email billing and payment readiness', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	it('parses checkout emails and rejects blanks', () => {
		expect(parseCheckoutEmail('  Guest@Example.com ')).toBe('Guest@Example.com');
		expect(parseCheckoutEmail('')).toBeNull();
		expect(parseCheckoutEmail('not-an-email')).toBeNull();
	});

	it('strips Saleor checkout ids from public snapshots', () => {
		expect(
			toPublicCheckout({ id: 'chk-secret', lines: [], subtotal: { amount: 1, currency: 'USD' } })
		).toEqual({ lines: [], subtotal: { amount: 1, currency: 'USD' } });
	});

	it('blocks payment when email, lines, shipping, or billing are missing', () => {
		const checkout = {
			lines: [
				{
					id: 'line-1',
					quantity: 1,
					variantId: 'v',
					variantName: 'M',
					productId: 'p',
					productName: 'Tee',
					productSlug: 'tee',
					thumbnail: null,
					unitPrice: { amount: 10, currency: 'USD' },
					lineTotal: { amount: 10, currency: 'USD' }
				}
			],
			subtotal: { amount: 10, currency: 'USD' }
		};
		const shipping = {
			subtotal: { amount: 10, currency: 'USD' },
			shippingPrice: { amount: 5, currency: 'USD' },
			total: { amount: 15, currency: 'USD' },
			shippingMethods: [],
			selectedShippingMethodId: 'ship-1',
			paymentGateways: [],
			email: 'guest@example.com',
			isShippingRequired: true,
			shippingAddress,
			billingAddressSet: true
		};

		expect(checkoutPaymentBlocker({ ...checkout, lines: [] }, shipping)?.code).toBe('EMPTY_CART');
		expect(checkoutPaymentBlocker(checkout, { ...shipping, email: null })?.code).toBe(
			'EMAIL_REQUIRED'
		);
		expect(
			checkoutPaymentBlocker(checkout, { ...shipping, selectedShippingMethodId: null })?.code
		).toBe('SHIPPING_METHOD_REQUIRED');
		expect(checkoutPaymentBlocker(checkout, { ...shipping, billingAddressSet: false })?.code).toBe(
			'BILLING_ADDRESS_REQUIRED'
		);
		expect(checkoutPaymentBlocker(checkout, shipping)).toBeNull();
	});

	it('copies shipping into billing via checkoutBillingAddressUpdate', async () => {
		vi.mocked(saleorFetch).mockResolvedValue({
			data: {
				checkoutBillingAddressUpdate: { checkout: saleorShippingFixture, errors: [] }
			}
		});

		const result = await updateBillingAddress('checkout-1', shippingAddress);
		expect(result.ok).toBe(true);
		expect(saleorFetch).toHaveBeenCalledWith(
			expect.stringContaining('CheckoutBillingAddressUpdate'),
			{
				id: 'checkout-1',
				billingAddress: shippingAddress
			}
		);
	});
});

describe('finishPaidCheckout', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.mocked(isSaleorEnabled).mockReturnValue(true);
	});

	function paidCookies() {
		const cookies = mockCookies();
		setCheckoutId(cookies as never, 'checkout-1');
		setCheckoutOwner(cookies as never, null);
		setTransactionId(cookies as never, 'tx-1');
		return cookies;
	}

	it('does not complete checkout unless the transaction event is successful', async () => {
		const cookies = paidCookies();
		vi.mocked(saleorFetch).mockImplementation(async (query: string) => {
			if (query.includes('CheckoutOwner')) {
				return { data: { checkout: { id: 'checkout-1', email: 'guest@example.com' } } };
			}
			if (query.includes('TransactionProcess')) {
				return {
					data: {
						transactionProcess: {
							transactionEvent: { type: 'CHARGE_FAILURE' },
							data: {},
							errors: []
						}
					}
				};
			}
			return { data: {} };
		});

		const result = await finishPaidCheckout(cookies as never, null);
		expect(result).toMatchObject({ ok: false, code: 'PAYMENT_INCOMPLETE' });
		expect(saleorFetch).not.toHaveBeenCalledWith(
			expect.stringContaining('CheckoutComplete'),
			expect.anything()
		);
		expect(getCheckoutId(cookies as never)).toBe('checkout-1');
	});

	it('completes checkout after CHARGE_SUCCESS', async () => {
		const cookies = paidCookies();
		vi.mocked(saleorFetch).mockImplementation(async (query: string) => {
			if (query.includes('CheckoutOwner')) {
				return { data: { checkout: { id: 'checkout-1', email: 'guest@example.com' } } };
			}
			if (query.includes('TransactionProcess')) {
				return {
					data: {
						transactionProcess: {
							transactionEvent: { type: 'CHARGE_SUCCESS' },
							data: {},
							errors: []
						}
					}
				};
			}
			if (query.includes('CheckoutShipping')) {
				return { data: { checkout: saleorShippingFixture } };
			}
			if (query.includes('CheckoutComplete')) {
				return { data: { checkoutComplete: { order: { id: 'order-99' }, errors: [] } } };
			}
			return { data: {} };
		});

		const result = await finishPaidCheckout(cookies as never, null);
		expect(result).toEqual({ ok: true, orderId: 'order-99' });
		expect(getCheckoutId(cookies as never)).toBeUndefined();
	});

	it('treats only charge or authorization success as payable', () => {
		expect(isSuccessfulPaymentEvent('CHARGE_SUCCESS')).toBe(true);
		expect(isSuccessfulPaymentEvent('AUTHORIZATION_SUCCESS')).toBe(true);
		expect(isSuccessfulPaymentEvent('CHARGE_ACTION_REQUIRED')).toBe(false);
		expect(isSuccessfulPaymentEvent('CHARGE_FAILURE')).toBe(false);
	});
});

describe('stripeAmountFromMajor', () => {
	it('converts decimal currencies to Stripe minor units', () => {
		expect(stripeAmountFromMajor(68.48, 'USD')).toBe(6848);
		expect(stripeAmountFromMajor(1200, 'JPY')).toBe(1200);
	});
});
