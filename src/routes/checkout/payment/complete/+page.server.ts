import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { isSaleorEnabled } from '#lib/server/saleor/client.ts';
import {
	finishPaidCheckout,
	getTransactionId,
	stripeReturnDataFromUrl
} from '#lib/server/saleor/checkout.ts';

export type PaymentCompleteStatus =
	| 'disabled'
	| 'no_transaction'
	| 'no_checkout'
	| 'process_failed'
	| 'payment_incomplete'
	| 'complete_failed'
	| 'success';

/** Stripe 3DS / redirect return — server runs transactionProcess then checkoutComplete. */
export const load: PageServerLoad = async ({ cookies, url, locals }) => {
	if (!isSaleorEnabled()) {
		return { status: 'disabled' as const };
	}

	const transactionId = getTransactionId(cookies);
	if (!transactionId) {
		return { status: 'no_transaction' as const };
	}

	const result = await finishPaidCheckout(
		cookies,
		locals.session,
		stripeReturnDataFromUrl(url.searchParams)
	);
	if (!result.ok) {
		if (result.code === 'NO_CHECKOUT') return { status: 'no_checkout' as const };
		if (result.code === 'NO_TRANSACTION') return { status: 'no_transaction' as const };
		if (result.code === 'PAYMENT_INCOMPLETE') {
			return { status: 'payment_incomplete' as const, error: result.error };
		}
		if (result.code === 'TRANSACTION_PROCESS_FAILED') {
			return { status: 'process_failed' as const, error: result.error };
		}
		return { status: 'complete_failed' as const, error: result.error };
	}

	throw redirect(303, `/account/orders?placed=${encodeURIComponent(result.orderId)}`);
};
