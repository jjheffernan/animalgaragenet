import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { ShippingAddressInput } from '#lib/types/checkout.ts';
import {
	bindCheckoutToSession,
	parseCheckoutEmail,
	toPublicShipping,
	updateBillingAddress,
	updateCheckoutEmail,
	updateDeliveryMethod,
	updateShippingAddress
} from '#lib/server/saleor/checkout.ts';
import { requireSaleorEnabled } from '#lib/server/saleor/checkout-route-helpers.ts';

interface ShippingBody {
	email?: string;
	address?: Partial<ShippingAddressInput>;
	billingAddress?: Partial<ShippingAddressInput>;
	deliveryMethodId?: string;
}

function parseAddress(body: Partial<ShippingAddressInput>): ShippingAddressInput | null {
	const firstName = body.firstName?.trim();
	const lastName = body.lastName?.trim();
	const streetAddress1 = body.streetAddress1?.trim();
	const city = body.city?.trim();
	const countryArea = body.countryArea?.trim();
	const postalCode = body.postalCode?.trim();
	const country = body.country?.trim();

	if (!firstName || !lastName || !streetAddress1 || !city || !postalCode || !country) {
		return null;
	}

	return {
		firstName,
		lastName,
		streetAddress1,
		city,
		countryArea: countryArea ?? '',
		postalCode,
		country
	};
}

/** Update shipping address and/or delivery method on the active checkout. */
export const POST: RequestHandler = async ({ request, cookies, locals }) => {
	const disabled = requireSaleorEnabled();
	if (disabled) return disabled;

	const checkoutId = await bindCheckoutToSession(cookies, locals.session);
	if (!checkoutId) {
		return json({ error: 'No active checkout', code: 'NO_CHECKOUT' }, { status: 400 });
	}

	const body = (await request.json()) as ShippingBody;
	const deliveryMethodId = body.deliveryMethodId?.trim();

	if (deliveryMethodId) {
		const result = await updateDeliveryMethod(checkoutId, deliveryMethodId);
		if (!result.ok) {
			return json({ error: result.error, code: 'DELIVERY_METHOD_FAILED' }, { status: 502 });
		}
		return json({ shipping: toPublicShipping(result.data) });
	}

	const email = parseCheckoutEmail(locals.session?.email ?? body.email);
	if (!email) {
		return json({ error: 'A valid email is required', code: 'INVALID_EMAIL' }, { status: 400 });
	}

	const address = parseAddress(body.address ?? {});
	if (!address) {
		return json(
			{ error: 'Complete shipping address is required', code: 'INVALID_ADDRESS' },
			{ status: 400 }
		);
	}

	const billing = body.billingAddress ? parseAddress(body.billingAddress) : address;
	if (!billing) {
		return json(
			{ error: 'Complete billing address is required', code: 'INVALID_BILLING_ADDRESS' },
			{ status: 400 }
		);
	}

	const emailUpdated = await updateCheckoutEmail(checkoutId, email);
	if (!emailUpdated) {
		return json({ error: 'Could not save email', code: 'EMAIL_UPDATE_FAILED' }, { status: 502 });
	}

	const result = await updateShippingAddress(checkoutId, address);
	if (!result.ok) {
		return json({ error: result.error, code: 'SHIPPING_ADDRESS_FAILED' }, { status: 502 });
	}

	const billingResult = await updateBillingAddress(checkoutId, billing);
	if (!billingResult.ok) {
		return json({ error: billingResult.error, code: 'BILLING_ADDRESS_FAILED' }, { status: 502 });
	}

	return json({ shipping: toPublicShipping(billingResult.data) });
};
