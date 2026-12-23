import { SALEOR_APP_TOKEN, SALEOR_CHANNEL } from '$app/env/private';
import { config } from '#lib/config/env.ts';

export interface GraphQLResponse<T> {
	data?: T;
	errors?: Array<{ message: string }>;
}

export function getSaleorChannel(): string {
	return SALEOR_CHANNEL ?? 'default-channel';
}

// @saleor-migration: intentional — env gate; see docs/commerce/saleor.md#quick-migration
/** True when `PUBLIC_SALEOR_API_URL` is set — live catalog reads are allowed. */
export function isSaleorEnabled(): boolean {
	return Boolean(config.saleorApiUrl);
}

export async function saleorFetch<T>(
	query: string,
	variables: Record<string, unknown> = {}
): Promise<GraphQLResponse<T>> {
	const url = config.saleorApiUrl;

	if (!url) {
		return { data: undefined, errors: [{ message: 'PUBLIC_SALEOR_API_URL not configured' }] };
	}

	const token = SALEOR_APP_TOKEN?.trim();
	const response = await fetch(url, {
		method: 'POST',
		redirect: 'manual',
		headers: {
			Accept: 'application/json',
			'Content-Type': 'application/json',
			...(token ? { Authorization: `Bearer ${token}` } : {})
		},
		body: JSON.stringify({ query, variables })
	});

	if (response.status >= 300 && response.status < 400) {
		return {
			errors: [
				{
					message: 'Saleor API redirected; check PUBLIC_SALEOR_API_URL is a public GraphQL URL'
				}
			]
		};
	}

	if (!response.ok) {
		return { errors: [{ message: `Saleor API error: ${response.status}` }] };
	}

	const contentType = response.headers.get('content-type') ?? '';
	if (!contentType.includes('json')) {
		return { errors: [{ message: `Saleor API returned non-JSON (${response.status})` }] };
	}

	return response.json();
}
