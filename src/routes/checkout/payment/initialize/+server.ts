import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import {
	DEFAULT_PAYMENT_GATEWAY_ID,
	bindCheckoutToSession,
	checkoutPaymentBlocker,
	getCheckoutShipping,
	initializePaymentGateway,
	initializeTransaction,
	paymentGatewayUnavailablePayload,
	recoverMissingCheckout,
	setTransactionId
} from '#lib/server/saleor/checkout.ts';
import { requireSaleorPaymentEnabled } from '#lib/server/saleor/checkout-route-helpers.ts';

interface InitializeBody {
	gatewayId?: string;
	amount?: number;
	gatewayData?: Record<string, unknown>;
	startTransaction?: boolean;
}

/** Initialize payment gateway config and optionally start a transaction. */
export const POST: RequestHandler = async ({ request, cookies, locals }) => {
	const disabled = requireSaleorPaymentEnabled();
	if (disabled) return disabled;

	const checkoutId = await bindCheckoutToSession(cookies, locals.session);
	if (!checkoutId) {
		return json({ error: 'No active checkout', code: 'NO_CHECKOUT' }, { status: 400 });
	}

	const body = (await request.json()) as InitializeBody;
	const gatewayId = body.gatewayId?.trim() || DEFAULT_PAYMENT_GATEWAY_ID;

	const snapshot = await getCheckoutShipping(checkoutId);
	if (!snapshot) {
		const recovered = await recoverMissingCheckout(cookies, checkoutId);
		return json(
			{
				error: recovered ? 'Checkout session expired' : 'Checkout total is unavailable',
				code: recovered ? 'NO_CHECKOUT' : 'INVALID_AMOUNT'
			},
			{ status: 400 }
		);
	}

	const blocker = checkoutPaymentBlocker(snapshot.checkout, snapshot.shipping);
	if (blocker) {
		return json({ error: blocker.error, code: blocker.code }, { status: 400 });
	}

	const amount = snapshot.shipping.total.amount;
	if (typeof amount !== 'number' || amount <= 0) {
		return json(
			{ error: 'Checkout total is unavailable', code: 'INVALID_AMOUNT' },
			{ status: 400 }
		);
	}

	const gatewayResult = await initializePaymentGateway(checkoutId, gatewayId, amount);
	if (!gatewayResult.ok) {
		return json(paymentGatewayUnavailablePayload(gatewayResult.error), { status: 502 });
	}

	if (!body.startTransaction) {
		return json({ gateway: gatewayResult.data, gatewayId });
	}

	const idempotencyKey = crypto.randomUUID();
	const txResult = await initializeTransaction(
		checkoutId,
		gatewayId,
		amount,
		body.gatewayData,
		idempotencyKey
	);

	if (!txResult.ok) {
		return json({ error: txResult.error, code: 'TRANSACTION_INIT_FAILED' }, { status: 502 });
	}

	setTransactionId(cookies, txResult.data.transactionId);

	return json({
		gateway: gatewayResult.data,
		gatewayId,
		data: txResult.data.data,
		eventType: txResult.data.eventType
	});
};
