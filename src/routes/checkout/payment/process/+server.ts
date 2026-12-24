import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	bindCheckoutToSession,
	getTransactionId,
	processTransaction,
	resolveBoundTransactionId
} from '#lib/server/saleor/checkout.ts';
import { requireSaleorPaymentEnabled } from '#lib/server/saleor/checkout-route-helpers.ts';

interface ProcessBody {
	transactionId?: string;
	data?: Record<string, unknown>;
}

/** Sync transaction status after 3DS or redirect (server-side proxy). */
export const POST: RequestHandler = async ({ request, cookies, locals }) => {
	const disabled = requireSaleorPaymentEnabled();
	if (disabled) return disabled;

	if (!(await bindCheckoutToSession(cookies, locals.session ?? null))) {
		return json({ error: 'No active checkout', code: 'NO_CHECKOUT' }, { status: 400 });
	}

	const body = (await request.json()) as ProcessBody;
	const bound = resolveBoundTransactionId(getTransactionId(cookies), body.transactionId);

	if (!bound.ok) {
		return json({ error: bound.error, code: bound.code }, { status: bound.status });
	}

	const result = await processTransaction(bound.transactionId, body.data);
	if (!result.ok) {
		return json({ error: result.error, code: 'TRANSACTION_PROCESS_FAILED' }, { status: 502 });
	}

	return json({
		eventType: result.data.eventType,
		data: result.data.data
	});
};
