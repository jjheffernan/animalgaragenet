-- AuthZ isolation: bind testimonial media links and public-form user_id to the owner.

drop policy if exists "Users manage own testimonial media links" on public.testimonial_media;

create policy "Users manage own testimonial media links"
	on public.testimonial_media
	for all
	to authenticated
	using (
		exists (
			select 1
			from public.media_assets ma
			where ma.id = media_asset_id
				and ma.user_id = auth.uid()
		)
		and exists (
			select 1
			from public.testimonials t
			where t.id = testimonial_id
				and t.user_id = auth.uid()
		)
	)
	with check (
		exists (
			select 1
			from public.media_assets ma
			where ma.id = media_asset_id
				and ma.user_id = auth.uid()
		)
		and exists (
			select 1
			from public.testimonials t
			where t.id = testimonial_id
				and t.user_id = auth.uid()
		)
	);

drop policy if exists "Public restock alert signup" on public.restock_alerts;

create policy "Public restock alert signup"
	on public.restock_alerts
	for insert
	to anon, authenticated
	with check (
		email is not null
		and length(trim(email)) > 3
		and product_id is not null
		and (user_id is null or user_id = auth.uid())
	);

drop policy if exists "Public bug report insert" on public.bug_reports;

create policy "Public bug report insert"
	on public.bug_reports
	for insert
	to anon, authenticated
	with check (user_id is null or user_id = auth.uid());
