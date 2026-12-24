import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	bindCheckoutToSession,
	clearCheckoutId,
	clearTransactionId,
	completeCheckout
} from '#lib/server/saleor/checkout.ts';
import { requireSaleorPaymentEnabled } from '#lib/server/saleor/checkout-route-helpers.ts';

/** Complete checkout after payment — creates Saleor order and clears session cookies. */
export const POST: RequestHandler = async ({ cookies, locals }) => {
	const disabled = requireSaleorPaymentEnabled();
	if (disabled) return disabled;

	const checkoutId = await bindCheckoutToSession(cookies, locals.session);
	if (!checkoutId) {
		return json({ error: 'No active checkout', code: 'NO_CHECKOUT' }, { status: 400 });
	}

	const result = await completeCheckout(checkoutId);
	if (!result.ok) {
		return json({ error: result.error, code: 'CHECKOUT_COMPLETE_FAILED' }, { status: 502 });
	}

	clearCheckoutId(cookies);
	clearTransactionId(cookies);

	return json({ orderId: result.data.orderId });
};
