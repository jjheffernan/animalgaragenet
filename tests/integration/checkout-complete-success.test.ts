import { beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as completePayment } from '../../src/routes/checkout/payment/complete/+server';
import type { RequestEvent } from '../../src/routes/checkout/payment/complete/$types';

vi.mock('#lib/server/saleor/checkout-route-helpers.ts', () => ({
	requireSaleorPaymentEnabled: vi.fn(() => null)
}));

vi.mock('#lib/server/saleor/checkout.ts', async () => {
	const actual = await vi.importActual<typeof import('#lib/server/saleor/checkout.ts')>(
		'#lib/server/saleor/checkout.ts'
	);
	return {
		...actual,
		finishPaidCheckout: vi.fn()
	};
});

import { finishPaidCheckout } from '#lib/server/saleor/checkout.ts';

describe('POST /checkout/payment/complete', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('does not report success when payment is incomplete', async () => {
		vi.mocked(finishPaidCheckout).mockResolvedValue({
			ok: false,
			status: 402,
			error: 'Payment is not complete yet.',
			code: 'PAYMENT_INCOMPLETE'
		});

		const response = await completePayment({
			cookies: {},
			locals: { session: null }
		} as unknown as RequestEvent);

		expect(response.status).toBe(402);
		const payload = await response.json();
		expect(payload.code).toBe('PAYMENT_INCOMPLETE');
	});
});
