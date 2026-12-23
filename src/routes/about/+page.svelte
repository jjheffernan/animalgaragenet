<script lang="ts">
	import SectionHeading from '#lib/components/shared/SectionHeading.svelte';
	import ManifestoBlock from '#lib/components/marketing/ManifestoBlock.svelte';
	import AnimatedReveal from '#lib/components/shared/AnimatedReveal.svelte';
</script>

<svelte:head>
	<title>About — Animal Garage</title>
</svelte:head>

<section class="relative overflow-hidden border-b border-zinc-800 py-24">
	<div
		class="absolute inset-0 bg-gradient-to-br from-red-950/50 via-zinc-950 to-zinc-900"
		aria-hidden="true"
	></div>
	<div class="absolute inset-0 bg-gradient-to-b from-zinc-950/80 to-zinc-950"></div>
	<div class="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
		<h1 class="font-display text-5xl font-black tracking-tight text-white uppercase sm:text-6xl">
			Our Story
		</h1>
		<p class="mt-4 max-w-2xl text-xl text-zinc-400">
			Where horsepower meets hustle — and every piece of merch carries the garage DNA.
		</p>
	</div>
</section>

<section class="border-b border-zinc-800 bg-red-950/10 py-20">
	<div class="mx-auto max-w-3xl px-4 text-center sm:px-6">
		<AnimatedReveal>
			<p class="text-xs font-bold tracking-[0.3em] text-red-500 uppercase">The Manifesto</p>
			<div class="mt-6 text-left">
				<ManifestoBlock />
			</div>
		</AnimatedReveal>
	</div>
</section>

<section class="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
	<AnimatedReveal>
		<SectionHeading title="Built in the Garage" />
		<div class="space-y-6 leading-relaxed text-zinc-400">
			<p>
				Animal Garage started as a small shop with big ambitions — a place where late nights, loud
				exhaust, and creative chaos collide. What began as wrenching on project cars evolved into a
				full automotive lifestyle brand.
			</p>
			<p>
				We draw from the raw energy of underground car culture — but with our own industrial edge.
				Redline accents, blacked-out aesthetics, and merch that actually holds up in the shop.
			</p>
			<p>
				Today, Animal Garage is a merchandising-forward digital touchpoint: shop drops, build
				content, and community — all connected through a headless commerce stack that scales
				globally.
			</p>
		</div>
	</AnimatedReveal>
</section>

<section class="mx-auto max-w-3xl px-4 py-20 sm:px-6 lg:px-8">
	<AnimatedReveal>
		<SectionHeading title="Brand Story" subtitle="From shop floor to your doorstep." />
		<p class="text-zinc-400">
			Every product we sell passes through our shop first. If it cannot survive grease, heat, and
			the occasional burnout, it does not make the cut. That is the Animal Garage standard — and it
			is non-negotiable.
		</p>
	</AnimatedReveal>
</section>
