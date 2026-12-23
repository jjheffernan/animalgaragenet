import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { buildAuthCallbackUrl } from '#lib/server/auth/callback-url.ts';
import { LOCAL_DEV_ACCOUNTS } from '#lib/server/auth/local-dev-accounts.ts';
import {
	devSignInAccount,
	isLocalDevAuthEnabled,
	isProductionHostname
} from '#lib/server/auth/local-dev.ts';
import { createMockUser, setSessionCookie, signInWithOtp } from '#lib/server/supabase/auth.ts';
import { createServerClient, isSupabaseConfigured } from '#lib/server/supabase/client.ts';
import { handleOAuthAction } from '#lib/server/auth/oauth-action.ts';
import { safeInternalRedirect } from '#lib/server/auth/safe-redirect.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.session) {
		const redirectTo = safeInternalRedirect(url.searchParams.get('redirect'));
		throw redirect(303, redirectTo);
	}

	const supabaseReady = isSupabaseConfigured();
	const localDevAuthEnabled = isLocalDevAuthEnabled({ url });

	return {
		supabaseReady,
		productionAuthMisconfigured: isProductionHostname(url.hostname) && !supabaseReady,
		localDevAuthEnabled,
		devAccounts: localDevAuthEnabled ? LOCAL_DEV_ACCOUNTS : [],
		redirectTo: safeInternalRedirect(url.searchParams.get('redirect'))
	};
};

export const actions: Actions = {
	magicLink: async ({ request, cookies, url }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '').trim();
		const name = String(form.get('name') ?? '').trim();
		const redirectTo = safeInternalRedirect(
			String(form.get('redirect') ?? url.searchParams.get('redirect') ?? '/account')
		);

		if (!email || !email.includes('@')) {
			return fail(400, { error: 'Enter a valid email address.', email, name });
		}

		const supabase = createServerClient({ cookies });
		if (supabase) {
			const result = await signInWithOtp(supabase, email, {
				emailRedirectTo: buildAuthCallbackUrl(url.origin, redirectTo),
				name: name || undefined
			});

			if (!result.ok) {
				return fail(400, { error: result.message, email, name });
			}

			return { success: true, message: result.message, email, name };
		}

		if (isProductionHostname(url.hostname)) {
			return fail(503, {
				error:
					'Sign-in is not configured for this site. Set Supabase environment variables on the host.',
				email,
				name
			});
		}

		const user = createMockUser(email, name);
		setSessionCookie(cookies, user);
		throw redirect(303, redirectTo);
	},

	devSignIn: async (event) => {
		if (!isLocalDevAuthEnabled(event)) {
			return fail(403, { error: 'Dev sign-in is not available.' });
		}

		const form = await event.request.formData();
		const email = String(form.get('email') ?? '').trim();
		const redirectTo = safeInternalRedirect(
			String(form.get('redirect') ?? event.url.searchParams.get('redirect') ?? '/account')
		);

		const account = LOCAL_DEV_ACCOUNTS.find((a) => a.email === email);
		if (!account) {
			return fail(400, { error: 'Unknown dev account.' });
		}

		const result = await devSignInAccount(event, event.locals.supabase, account);
		if (!result.ok) {
			return fail(400, { error: result.message });
		}

		throw redirect(303, redirectTo);
	},

	oauth: handleOAuthAction
};
