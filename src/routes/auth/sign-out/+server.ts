import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { clearCheckoutSession } from '#lib/server/saleor/checkout.ts';
import { signOut } from '#lib/server/supabase/auth.ts';

export const POST: RequestHandler = async ({ locals, cookies }) => {
	await signOut(locals.supabase, cookies);
	clearCheckoutSession(cookies);
	throw redirect(303, '/');
};
