import tailwindcss from '@tailwindcss/vite';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';
import { resolveAdapter } from './scripts/resolve-adapter.ts';

export default defineConfig(async () => {
	const adapter = await resolveAdapter();

	return {
		test: {
			include: ['src/**/*.{test,spec}.{js,ts}', 'tests/**/*.{test,spec}.{js,ts}'],
			environment: 'node'
		},
		// sanitize-html (CJS) requires htmlparser2@12 (ESM-only). Netlify/Lambda disables
		// require(ESM); bundle the chain into SSR output so the boundary is resolved at build.
		ssr: {
			noExternal: [
				'sanitize-html',
				'htmlparser2',
				'escape-string-regexp',
				'is-plain-object',
				'parse-srcset',
				'postcss',
				'launder'
			]
		},
		plugins: [
			tailwindcss(),
			sveltekit({
				compilerOptions: {
					// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
					runes: ({ filename }) =>
						filename.split(/[/\\]/).includes('node_modules') ? undefined : true
				},
				// ADAPTER=auto|node|netlify|cloudflare — see docs/infrastructure/multi-deploy.md
				adapter
			})
		]
	};
});
