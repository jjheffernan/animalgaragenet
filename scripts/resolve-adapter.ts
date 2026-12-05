/**
 * Select SvelteKit adapter from ADAPTER env.
 * auto (default) | node | netlify | cloudflare
 *
 * Uses dynamic import so wrangler only loads for Cloudflare builds.
 */
import type { Adapter } from '@sveltejs/kit';

export type AdapterName = 'auto' | 'node' | 'netlify' | 'cloudflare';

export async function resolveAdapter(
	name = process.env.ADAPTER ?? 'auto'
): Promise<Adapter> {
	const key = name.toLowerCase() as AdapterName;

	switch (key) {
		case 'node': {
			const { default: node } = await import('@sveltejs/adapter-node');
			return node({ out: 'build', precompress: true });
		}
		case 'netlify': {
			const { default: netlify } = await import('@sveltejs/adapter-netlify');
			return netlify({
				edge: false,
				nodeVersion: 'nodejs24.x',
				split: false
			});
		}
		case 'cloudflare': {
			const { default: cloudflare } = await import('@sveltejs/adapter-cloudflare');
			return cloudflare();
		}
		case 'auto': {
			const { default: auto } = await import('@sveltejs/adapter-auto');
			return auto();
		}
		default:
			throw new Error(
				`Unknown ADAPTER="${name}". Use one of: auto, node, netlify, cloudflare`
			);
	}
}
