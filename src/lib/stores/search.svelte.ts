import { locale } from '#lib/stores/locale.svelte.ts';
import { isProductionSiteUrl } from '#lib/config/env.ts';
import type { CatalogSearchResults } from '#lib/server/catalog/search.ts';
import type { BuildThread, Guide } from '#lib/types/domain.ts';
import type { Product } from '#lib/types/saleor.ts';

type MockSearchHelpers = {
	searchProducts: (query: string) => Product[];
	searchParts: (query: string) => Product[];
	searchBuilds: (query: string) => BuildThread[];
	searchGuides: (query: string) => Guide[];
};

class SearchState {
	open = $state(false);
	query = $state('');
	apiResults = $state<CatalogSearchResults | null>(null);
	useMockFallback = $state(false);
	searching = $state(false);
	mockSearch = $state.raw<MockSearchHelpers | null>(null);

	productResults = $derived(
		(this.useMockFallback && this.mockSearch
			? this.mockSearch.searchProducts(this.query)
			: (this.apiResults?.products ?? [])
		).slice(0, 5)
	);
	partResults = $derived(
		(this.useMockFallback && this.mockSearch
			? this.mockSearch.searchParts(this.query)
			: (this.apiResults?.parts ?? [])
		).slice(0, 5)
	);
	buildResults = $derived(
		(this.useMockFallback && this.mockSearch
			? this.mockSearch.searchBuilds(this.query)
			: (this.apiResults?.builds ?? [])
		).slice(0, 3)
	);
	guideResults = $derived(
		(this.useMockFallback && this.mockSearch
			? this.mockSearch.searchGuides(this.query)
			: (this.apiResults?.guides ?? [])
		).slice(0, 3)
	);
	hasResults = $derived(
		this.query.length > 0 &&
			this.productResults.length +
				this.partResults.length +
				this.buildResults.length +
				this.guideResults.length >
				0
	);

	openModal() {
		this.open = true;
	}

	closeModal() {
		this.open = false;
		this.query = '';
		this.apiResults = null;
		this.useMockFallback = false;
		this.searching = false;
	}

	toggle() {
		if (this.open) this.closeModal();
		else this.openModal();
	}

	setQuery(q: string) {
		this.query = q;
	}

	private async loadMockSearchHelpers(): Promise<MockSearchHelpers> {
		if (this.mockSearch) return this.mockSearch;
		const [products, parts, builds, guides] = await Promise.all([
			import('#lib/data/mock/products.ts'),
			import('#lib/data/mock/parts.ts'),
			import('#lib/data/mock/builds.ts'),
			import('#lib/data/mock/guides.ts')
		]);
		const helpers: MockSearchHelpers = {
			searchProducts: products.searchProducts,
			searchParts: parts.searchParts,
			searchBuilds: builds.searchBuilds,
			searchGuides: guides.searchGuides
		};
		this.mockSearch = helpers;
		return helpers;
	}

	/** Debounced catalog search; return cleanup for `$effect`. */
	scheduleSearch(query: string, localeCode = locale.code): () => void {
		const q = query.trim();
		if (!q) {
			this.apiResults = null;
			this.useMockFallback = false;
			this.searching = false;
			return () => {};
		}

		const controller = new AbortController();
		this.searching = true;

		const timer = setTimeout(async () => {
			try {
				const params = new URLSearchParams({ q, locale: localeCode });
				const res = await fetch(`/api/catalog/search?${params}`, { signal: controller.signal });
				if (!res.ok) throw new Error('Search request failed');
				this.apiResults = (await res.json()) as CatalogSearchResults;
				this.useMockFallback = false;
			} catch {
				if (controller.signal.aborted) return;
				this.apiResults = null;
				if (isProductionSiteUrl()) {
					this.useMockFallback = false;
					return;
				}
				try {
					await this.loadMockSearchHelpers();
					if (controller.signal.aborted) return;
					this.useMockFallback = true;
				} catch {
					this.useMockFallback = false;
				}
			} finally {
				if (!controller.signal.aborted) this.searching = false;
			}
		}, 200);

		return () => {
			clearTimeout(timer);
			controller.abort();
		};
	}
}

export const search = new SearchState();
