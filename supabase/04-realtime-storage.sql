-- ============================================================
-- VESTA — SCRIPT 04 : REALTIME + STORAGE
-- À exécuter UNE SEULE FOIS après le script 03
-- ============================================================

-- ---------- Realtime : synchro instantanée entre appareils ----------
alter publication supabase_realtime add table public.products;
alter publication supabase_realtime add table public.product_variants;
alter publication supabase_realtime add table public.categories;
alter publication supabase_realtime add table public.banners;
alter publication supabase_realtime add table public.promos;
alter publication supabase_realtime add table public.reviews;
alter publication supabase_realtime add table public.orders;

-- ---------- Storage : bucket public pour les images ----------
insert into storage.buckets (id, name, public)
values ('images', 'images', true)
on conflict (id) do nothing;

create policy "images_public_read" on storage.objects
  for select using (bucket_id = 'images');

create policy "images_admin_insert" on storage.objects
  for insert with check (bucket_id = 'images' and public.is_admin());

create policy "images_admin_update" on storage.objects
  for update using (bucket_id = 'images' and public.is_admin())
  with check (bucket_id = 'images' and public.is_admin());

create policy "images_admin_delete" on storage.objects
  for delete using (bucket_id = 'images' and public.is_admin());
