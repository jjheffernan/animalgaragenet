import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { finishPaidCheckout } from '#lib/server/saleor/checkout.ts';
import { requireSaleorPaymentEnabled } from '#lib/server/saleor/checkout-route-helpers.ts';

/** Complete checkout after payment — creates Saleor order and clears session cookies. */
export const POST: RequestHandler = async ({ cookies, locals }) => {
	const disabled = requireSaleorPaymentEnabled();
	if (disabled) return disabled;

	const result = await finishPaidCheckout(cookies, locals.session);
	if (!result.ok) {
		return json({ error: result.error, code: result.code }, { status: result.status });
	}

	return json({ orderId: result.orderId });
};
