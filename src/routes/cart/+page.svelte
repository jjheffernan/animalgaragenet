<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import AnimatedReveal from '#lib/components/shared/AnimatedReveal.svelte';
	import CartActions from '#lib/components/cart/CartActions.svelte';
	import MiniProductRow from '#lib/components/catalog/MiniProductRow.svelte';
	import { cart } from '#lib/stores/cart.svelte.ts';
	import { locale } from '#lib/stores/locale.svelte.ts';

	let { data } = $props();

	onMount(() => {
		cart.init();
		if (data.saleorEnabled) {
			cart.hydrateCheckout(data.checkout);
		} else {
			cart.hydrateMockPromo(data.mockPromo);
		}
	});

	const cartProducts = $derived(
		cart.getCartProducts().map(({ item, product }) => {
			const variant = product.variants.find((v) => v.id === item.variantId) ?? product.variants[0];
			return { product, variant, quantity: item.quantity };
		})
	);

	const saleorCheckout = $derived(cart.checkout ?? (data.saleorEnabled ? data.checkout : null));
	const checkoutLines = $derived(saleorCheckout?.lines ?? []);
	const useSaleorDisplay = $derived(data.saleorEnabled && saleorCheckout !== null);
	const isEmpty = $derived(
		useSaleorDisplay ? checkoutLines.length === 0 : cartProducts.length === 0
	);
	const subtotal = $derived(saleorCheckout?.subtotal.amount ?? cart.subtotal);
	const subtotalCurrency = $derived(saleorCheckout?.subtotal.currency ?? cart.subtotalCurrency);
	const upsells = $derived(cart.getUpsellSuggestions(4));
	const freeShippingRemaining = $derived(Math.max(0, data.freeShippingThreshold - subtotal));
	const freeShippingQualified = $derived(subtotal >= data.freeShippingThreshold);

	function updateQty(productId: string, variantId: string, delta: number) {
		const line = cart.items.find((l) => l.productId === productId && l.variantId === variantId);
		if (!line) return;
		cart.updateQuantity(productId, variantId, line.quantity + delta);
	}

	function updateSaleorQty(lineId: string, quantity: number) {
		cart.updateSaleorLineQuantity(lineId, quantity);
	}
</script>

<svelte:head>
	<title>Cart — Animal Garage</title>
</svelte:head>

<section class="border-b border-zinc-800 bg-zinc-900/50 py-16">
	<div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
		<h1 class="font-display text-4xl font-bold tracking-wider text-white uppercase">Cart</h1>
	</div>
</section>

<section class="mx-auto max-w-7xl px-4 py-16 pb-72 sm:px-6 sm:pb-16 lg:px-8">
	<div class="grid gap-12 lg:grid-cols-3">
		<div class="space-y-4 lg:col-span-2">
			{#if isEmpty}
				<AnimatedReveal>
					<p class="text-zinc-400">Your cart is empty.</p>
				</AnimatedReveal>
			{:else if useSaleorDisplay}
				{#each checkoutLines as line (line.id)}
					<div class="flex gap-4 rounded-sm border border-zinc-800 bg-zinc-900 p-4">
						{#if line.thumbnail}
							<img
								src={line.thumbnail.url}
								alt={line.productName}
								class="h-24 w-24 rounded-sm object-cover"
							/>
						{/if}
						<div class="flex flex-1 flex-col justify-between">
							<div>
								<a
									href={resolve(`shop/${line.productSlug}`)}
									class="font-medium text-white hover:text-red-400"
								>
									{line.productName}
								</a>
								<p class="text-sm text-zinc-500">{line.variantName}</p>
							</div>
							<div class="flex items-center gap-4">
								<div class="flex items-center gap-2">
									<button
										type="button"
										onclick={() => updateSaleorQty(line.id, line.quantity - 1)}
										class="flex h-8 w-8 items-center justify-center rounded-sm border border-zinc-700 text-zinc-400 transition hover:border-zinc-500 hover:text-white"
									>
										−
									</button>
									<span class="w-8 text-center text-white">{line.quantity}</span>
									<button
										type="button"
										onclick={() => updateSaleorQty(line.id, line.quantity + 1)}
										class="flex h-8 w-8 items-center justify-center rounded-sm border border-zinc-700 text-zinc-400 transition hover:border-zinc-500 hover:text-white"
									>
										+
									</button>
								</div>
								<button
									type="button"
									onclick={() => cart.removeSaleorLine(line.id)}
									class="text-xs text-zinc-600 hover:text-red-500"
								>
									Remove
								</button>
								<p class="ml-auto font-medium text-white">
									{locale.formatMoneyValue(line.lineTotal)}
								</p>
							</div>
						</div>
					</div>
				{/each}
			{:else}
				{#each cartProducts as item (item.variant.id)}
					<div class="flex gap-4 rounded-sm border border-zinc-800 bg-zinc-900 p-4">
						{#if item.product.thumbnail}
							<img
								src={item.product.thumbnail.url}
								alt={item.product.name}
								class="h-24 w-24 rounded-sm object-cover"
							/>
						{/if}
						<div class="flex flex-1 flex-col justify-between">
							<div>
								<a
									href={resolve(`shop/${item.product.slug}`)}
									class="font-medium text-white hover:text-red-400"
								>
									{item.product.name}
								</a>
								<p class="text-sm text-zinc-500">{item.variant.name}</p>
							</div>
							<div class="flex items-center gap-4">
								<div class="flex items-center gap-2">
									<button
										type="button"
										onclick={() => updateQty(item.product.id, item.variant.id, -1)}
										class="flex h-8 w-8 items-center justify-center rounded-sm border border-zinc-700 text-zinc-400 transition hover:border-zinc-500 hover:text-white"
									>
										−
									</button>
									<span class="w-8 text-center text-white">{item.quantity}</span>
									<button
										type="button"
										onclick={() => updateQty(item.product.id, item.variant.id, 1)}
										class="flex h-8 w-8 items-center justify-center rounded-sm border border-zinc-700 text-zinc-400 transition hover:border-zinc-500 hover:text-white"
									>
										+
									</button>
								</div>
								<p class="ml-auto font-medium text-white">
									{locale.formatPrice(
										item.variant.pricing.price.amount * item.quantity,
										item.variant.pricing.price.currency
									)}
								</p>
							</div>
						</div>
					</div>
				{/each}
			{/if}
		</div>

		<div
			class="fixed right-0 bottom-0 left-0 z-40 h-fit border-t border-zinc-800 bg-zinc-950 p-4 lg:static lg:z-auto lg:rounded-sm lg:border lg:border-zinc-800 lg:bg-zinc-900/50 lg:p-6"
		>
			<h2 class="font-display text-lg font-bold text-white uppercase">Order Summary</h2>
			<div class="mt-4 flex justify-between text-zinc-400">
				<span>Subtotal</span>
				<span class="text-white">{locale.formatPrice(subtotal, subtotalCurrency)}</span>
			</div>
			{#if !freeShippingQualified}
				<p class="mt-2 text-xs text-zinc-500">
					Add {locale.formatPrice(freeShippingRemaining, subtotalCurrency)} for free shipping
				</p>
			{:else}
				<p class="mt-2 text-xs text-green-400">You qualify for free standard shipping</p>
			{/if}
			<div class="mt-6">
				<CartActions empty={isEmpty} />
			</div>
		</div>
	</div>
</section>

{#if !useSaleorDisplay && upsells.length > 0}
	<section class="border-t border-zinc-800 bg-zinc-900/30 py-16">
		<div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
			<MiniProductRow products={upsells} title="You Might Also Like" limit={4} />
		</div>
	</section>
{/if}
