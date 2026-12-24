import { fail } from '@sveltejs/kit';
import { getPromoStatus, redeemCode } from '#lib/server/checkout/promo.ts';
import { isSaleorEnabled } from '#lib/server/saleor/client.ts';
import { MOCK_PROMO_CODES } from '#lib/data/mock/promo-codes.ts';
import { mocksAllowed } from '#lib/server/mock-fallback-guard.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ cookies, locals }) => {
	const status = await getPromoStatus(cookies, locals.session);
	return {
		saleorEnabled: status.saleorEnabled,
		checkout: status.checkout,
		mockPromo: status.mockPromo,
		mockCodesHint: isSaleorEnabled() || !mocksAllowed() ? [] : MOCK_PROMO_CODES.map((p) => p.code)
	};
};

export const actions: Actions = {
	apply: async ({ request, cookies, url, getClientAddress, locals }) => {
		const form = await request.formData();
		const code = String(form.get('code') ?? '').trim();
		const locale = url.searchParams.get('locale') ?? 'en-US';

		const result = await redeemCode(cookies, code, locale, getClientAddress(), locals.session);
		if (!result.ok) {
			return fail(400, { error: result.message, code });
		}

		return {
			success: true,
			message: result.message,
			checkout: result.checkout ?? null,
			mockPromo: result.mockPromo ?? null
		};
	}
};
