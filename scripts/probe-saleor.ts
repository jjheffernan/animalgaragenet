/**
 * Read-only Saleor GraphQL smoke probe.
 * Usage: npx tsx --env-file=.env scripts/probe-saleor.ts
 */
import { PRODUCTS_QUERY, PRODUCT_BY_SLUG_QUERY } from '../src/lib/server/saleor/queries.ts';

const url = process.env.PUBLIC_SALEOR_API_URL?.trim();
const channel = process.env.SALEOR_CHANNEL?.trim() || 'default-channel';

if (!url) {
	console.error('PUBLIC_SALEOR_API_URL is unset — set it in .env then re-run.');
	process.exit(1);
}

async function gql(query: string, variables: Record<string, unknown>) {
	const res = await fetch(url!, {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({ query, variables })
	});
	const body = (await res.json()) as {
		data?: unknown;
		errors?: Array<{ message: string }>;
	};
	return { ok: res.ok, status: res.status, body };
}

const shop = await gql(`{ shop { name } }`, {});
console.log('shop:', shop.status, JSON.stringify(shop.body).slice(0, 200));

const list = await gql(PRODUCTS_QUERY, { channel, first: 5 });
if (list.body.errors?.length) {
	console.error('PRODUCTS_QUERY errors:', list.body.errors);
	process.exit(1);
}

const edges =
	(
		list.body.data as
			{ products?: { edges?: Array<{ node?: { slug?: string; name?: string } }> } } | undefined
	)?.products?.edges ?? [];
console.log(`products(${channel}): ${edges.length} sample(s)`);
for (const { node } of edges) {
	console.log(`  - ${node?.slug} · ${node?.name}`);
}

if (edges[0]?.node?.slug) {
	const detail = await gql(PRODUCT_BY_SLUG_QUERY, { slug: edges[0].node.slug, channel });
	if (detail.body.errors?.length) {
		console.error('PRODUCT_BY_SLUG_QUERY errors:', detail.body.errors);
		process.exit(1);
	}
	console.log('detail ok for', edges[0].node.slug);
}

console.log('Saleor probe passed.');
