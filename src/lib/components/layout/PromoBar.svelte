<script lang="ts">
	import { promo } from '#lib/stores/promo.svelte.ts';
	import { getPromoBannerId, setPromoBannerId } from '#lib/cookies/client.ts';
	import { getActiveBanners } from '#lib/data/mock/banners.ts';
	import { getActiveCampaign } from '#lib/data/mock/campaigns.ts';
	import { isProductionSiteUrl } from '#lib/config/env.ts';
	import { resolvePath } from '#lib/utils/paths.ts';
	import CountdownTimer from '#lib/components/marketing/CountdownTimer.svelte';
	import type { PromoBanner } from '#lib/types/domain.ts';

	const production = isProductionSiteUrl();
	const productionBanner: PromoBanner = {
		id: 'free-shipping',
		message: 'FREE SHIPPING on orders over $75 — domestic US',
		link: '/shop',
		linkLabel: 'Shop Now'
	};
	const banners = production ? [productionBanner] : getActiveBanners();
	const campaign = production ? undefined : getActiveCampaign();

	function pickBannerIndex(): number {
		if (banners.length <= 1) return 0;
		if (typeof window === 'undefined') return 0;
		const stored = getPromoBannerId();
		if (stored) {
			const idx = banners.findIndex((b) => b.id === stored);
			if (idx >= 0) return idx;
		}
		const idx = Math.floor(Math.random() * banners.length);
		setPromoBannerId(banners[idx].id);
		return idx;
	}

	const bannerIndex = pickBannerIndex();

	const current = $derived(banners[bannerIndex] ?? banners[0]);
	const endDate = $derived(
		production ? current?.endDate : (current?.endDate ?? campaign?.availableUntil)
	);

	function initPromo() {
		promo.init();
	}
</script>

{#if promo.visible && current}
	<div class="relative bg-red-600 text-white" {@attach initPromo}>
		<div
			class="mx-auto flex max-w-7xl items-center justify-center gap-4 px-4 py-2 text-xs font-medium tracking-wider uppercase sm:text-sm"
		>
			<span>{current.message}</span>
			{#if endDate}
				<CountdownTimer {endDate} />
			{/if}
			{#if current.link}
				<a href={resolvePath(current.link)} class="underline hover:no-underline">
					{current.linkLabel ?? 'Learn More'}
				</a>
			{/if}
		</div>
		<button
			type="button"
			class="absolute top-1/2 right-2 -translate-y-1/2 p-1 text-white/80 hover:text-white"
			aria-label="Dismiss promo"
			onclick={() => promo.dismiss()}
		>
			<svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
				<path
					stroke-linecap="round"
					stroke-linejoin="round"
					stroke-width="2"
					d="M6 18L18 6M6 6l12 12"
				/>
			</svg>
		</button>
	</div>
{/if}
