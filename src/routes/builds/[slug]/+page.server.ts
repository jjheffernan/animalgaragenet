import { error } from '@sveltejs/kit';
import { getBuildLinkedProducts } from '#lib/server/catalog/related.ts';
import { getPublicBuildBySlug } from '#lib/server/builds/public.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const build = await getPublicBuildBySlug(params.slug);
	if (!build) error(404, 'Build not found');

	return {
		build,
		products: await getBuildLinkedProducts(build)
	};
};
