<script lang="ts">
	import type { Product } from '#lib/types/saleor.ts';
	import MiniProductRow from '#lib/components/catalog/MiniProductRow.svelte';

	interface Props {
		products?: Product[];
		limit?: number;
		class?: string;
	}

	let { products: productsProp, limit = 4, class: className = '' }: Props = $props();

	const products = $derived(productsProp ?? []);
</script>

<MiniProductRow
	{products}
	title="Staff Picks"
	subtitle="Hand-picked by the Animal Garage crew"
	viewAllHref="/shop?collection=staff-picks"
	viewAllLabel="View All Staff Picks →"
	{limit}
	class={className}
/>
