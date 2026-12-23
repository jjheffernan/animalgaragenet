<script lang="ts">
	import { resolvePath } from '#lib/utils/paths.ts';
	import NewsletterSignup from '#lib/components/marketing/NewsletterSignup.svelte';

	const helpfulLinkColumns = [
		[
			{ label: 'Our Story', href: '/about' },
			{ label: 'Support', href: '/support' },
			{ label: 'Contact', href: '/contact' },
			{ label: 'Report a Bug', href: '/support/report-bug' },
			{ label: 'Order Status', href: '/account/orders' },
			{ label: 'Wholesale', href: '/wholesale' },
			{ label: 'Military Discount', href: '/military' }
		],
		[
			{ label: 'Shop', href: '/shop' },
			{ label: 'Parts', href: '/parts' },
			{ label: 'Gift Cards', href: '/gift-cards' },
			{ label: 'Builds', href: '/builds' }
		],
		[
			{ label: 'Shipping Policy', href: '/policies/shipping' },
			{ label: 'Refund Policy', href: '/policies/refunds' },
			{ label: 'Privacy Policy', href: '/policies/privacy' },
			{ label: 'Blog', href: '/blog' }
		]
	] as const;

	const helpfulLinks = helpfulLinkColumns.flat();
</script>

<footer class="border-t border-zinc-800 bg-zinc-950">
	<div class="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-12 lg:px-8">
		<div class="grid gap-5 lg:grid-cols-2 lg:gap-x-12 lg:gap-y-10">
			<!-- Brand: logo + newsletter -->
			<div>
				<a href={resolvePath('/')} class="inline-flex items-center gap-3">
					<img src="/logo.svg" alt="" width="40" height="40" class="h-10 w-10 shrink-0" />
					<span class="font-display text-lg font-bold tracking-widest text-white uppercase">
						Animal Garage
					</span>
				</a>

				<div class="mt-4 w-full lg:mt-6 lg:max-w-sm [&_form]:space-y-2 lg:[&_form]:space-y-3">
					<NewsletterSignup />
				</div>
			</div>

			<!-- Helpful links — desktop -->
			<div class="hidden lg:block">
				<p class="text-xs font-bold tracking-widest text-zinc-400 uppercase">Helpful Links</p>
				<div class="mt-4 grid grid-cols-3 gap-x-8 gap-y-1">
					{#each helpfulLinkColumns as column (column[0].href)}
						<ul class="space-y-1.5">
							{#each column as link (link.href)}
								<li>
									<a
										href={resolvePath(link.href)}
										class="text-sm text-zinc-500 transition hover:text-red-500"
									>
										{link.label}
									</a>
								</li>
							{/each}
						</ul>
					{/each}
				</div>
			</div>

			<!-- Helpful links — mobile (always visible) -->
			<div class="w-full lg:hidden">
				<p class="text-xs font-bold tracking-widest text-zinc-400 uppercase">Helpful Links</p>
				<ul class="mt-3 grid grid-cols-2 gap-x-4">
					{#each helpfulLinks as link (link.href)}
						<li>
							<a
								href={resolvePath(link.href)}
								class="block py-1.5 text-sm text-zinc-500 transition hover:text-red-500"
							>
								{link.label}
							</a>
						</li>
					{/each}
				</ul>
			</div>
		</div>

		<!-- Bottom bar -->
		<div
			class="mt-5 flex flex-col items-center justify-between gap-2 border-t border-zinc-800 pt-4 text-center text-xs text-zinc-600 sm:mt-6 sm:flex-row sm:gap-3 sm:pt-6 sm:text-left"
		>
			<p>&copy; {new Date().getFullYear()} Animal Garage. All rights reserved.</p>
			<p class="flex items-center gap-1.5 text-zinc-500">
				<svg
					class="h-3.5 w-3.5"
					fill="none"
					viewBox="0 0 24 24"
					stroke="currentColor"
					aria-hidden="true"
				>
					<path
						stroke-linecap="round"
						stroke-linejoin="round"
						stroke-width="2"
						d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
					/>
				</svg>
				Secure checkout
			</p>
		</div>
	</div>
</footer>
