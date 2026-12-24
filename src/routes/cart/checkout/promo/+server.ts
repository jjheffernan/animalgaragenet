import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { clearCode, getPromoStatus, redeemCode } from '#lib/server/checkout/promo.ts';

interface PromoBody {
	code?: string;
}

export const GET: RequestHandler = async ({ cookies, locals }) => {
	const status = await getPromoStatus(cookies, locals.session);
	return json(status);
};

export const POST: RequestHandler = async ({ request, cookies, url, getClientAddress, locals }) => {
	const body = (await request.json()) as PromoBody;
	const code = String(body.code ?? '').trim();
	const locale = url.searchParams.get('locale') ?? 'en-US';

	const result = await redeemCode(cookies, code, locale, getClientAddress(), locals.session);
	if (!result.ok) {
		return json({ error: result.message }, { status: 400 });
	}

	return json({
		message: result.message,
		checkout: result.checkout ?? null,
		mockPromo: result.mockPromo ?? null
	});
};

export const DELETE: RequestHandler = async ({ request, cookies, url, locals }) => {
	const body = (await request.json()) as PromoBody;
	const code = String(body.code ?? '').trim();
	const locale = url.searchParams.get('locale') ?? 'en-US';

	const result = await clearCode(cookies, code, locale, locals.session);
	if (!result.ok) {
		return json({ error: result.message }, { status: 400 });
	}

	return json({
		message: result.message,
		checkout: result.checkout ?? null,
		mockPromo: result.mockPromo ?? null
	});
};
