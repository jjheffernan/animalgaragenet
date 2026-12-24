import { config } from '#lib/config/env.ts';
import type { PageServerLoad } from './$types';
import { getMockPromo } from '#lib/server/checkout/promo.ts';
import { isSaleorEnabled } from '#lib/server/saleor/client.ts';
import {
	bindCheckoutToSession,
	getCheckoutLines,
	recoverMissingCheckout,
	toPublicCheckout
} from '#lib/server/saleor/checkout.ts';
import { getFreeShippingThresholdForLocale } from '#lib/server/saleor/shipping-promo.ts';
import { mocksAllowed } from '#lib/server/mock-fallback-guard.ts';

// @saleor-migration: intentional — checkout scaffold load; see docs/commerce/saleor.md#quick-migration
export const load: PageServerLoad = async ({ cookies, url, locals }) => {
	const saleorEnabled = isSaleorEnabled();
	const locale = url.searchParams.get('locale') ?? config.defaultLocale;

	if (!saleorEnabled) {
		return {
			saleorEnabled,
			checkout: null,
			mockPromo: mocksAllowed() ? getMockPromo(cookies) : null,
			freeShippingThreshold: getFreeShippingThresholdForLocale(locale)
		};
	}

	const checkoutId = await bindCheckoutToSession(cookies, locals.session);
	if (!checkoutId) {
		return {
			saleorEnabled,
			checkout: null,
			mockPromo: null,
			freeShippingThreshold: getFreeShippingThresholdForLocale(locale)
		};
	}

	const checkout = await getCheckoutLines(checkoutId);
	if (!checkout) await recoverMissingCheckout(cookies, checkoutId);
	return {
		saleorEnabled,
		checkout: checkout ? toPublicCheckout(checkout) : null,
		mockPromo: null,
		freeShippingThreshold: getFreeShippingThresholdForLocale(locale)
	};
};
