-- ============================================================
-- VESTA — SCRIPT 03 : SÉCURITÉ RLS (Row Level Security)
-- À exécuter UNE SEULE FOIS après les scripts 01 et 02
--
-- Principe :
--  • le PUBLIC lit uniquement ce qui est visible sur le site
--    (produits publiés, catégories visibles, bannières actives,
--     promos actives, avis approuvés, paramètres publics)
--  • les COMMANDES ne sont créées que via place_order()
--    (fonction security definer) → impossible de commander
--    sans décrémenter le stock
--  • TOUTE écriture de gestion = admin uniquement
--    (app_metadata.role = 'admin' dans le JWT)
-- ============================================================

alter table public.products enable row level security;
alter table public.product_variants enable row level security;
alter table public.categories enable row level security;
alter table public.banners enable row level security;
alter table public.promos enable row level security;
alter table public.reviews enable row level security;
alter table public.settings enable row level security;
alter table public.orders enable row level security;
alter table public.profiles enable row level security;

-- ---------- Produits ----------
create policy "products_public_read" on public.products
  for select using (published or public.is_admin());
create policy "products_admin_insert" on public.products
  for insert with check (public.is_admin());
create policy "products_admin_update" on public.products
  for update using (public.is_admin()) with check (public.is_admin());
create policy "products_admin_delete" on public.products
  for delete using (public.is_admin());

-- ---------- Variantes de stock ----------
-- Lecture publique (le stock est affiché sur le site)
create policy "variants_public_read" on public.product_variants
  for select using (true);
create policy "variants_admin_write" on public.product_variants
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Catégories ----------
create policy "categories_public_read" on public.categories
  for select using (visible or public.is_admin());
create policy "categories_admin_write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Bannières ----------
create policy "banners_public_read" on public.banners
  for select using (active or public.is_admin());
create policy "banners_admin_write" on public.banners
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Promos ----------
create policy "promos_public_read" on public.promos
  for select using (active or public.is_admin());
create policy "promos_admin_write" on public.promos
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Avis ----------
create policy "reviews_public_read" on public.reviews
  for select using (approved or public.is_admin());
create policy "reviews_public_insert" on public.reviews
  for insert with check (true);
create policy "reviews_admin_write" on public.reviews
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Paramètres ----------
-- Table de base : admin uniquement.
-- Le public passe par la vue settings_public (champs sensibles retirés).
create policy "settings_admin_all" on public.settings
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- Commandes ----------
-- Lecture : admin uniquement.
-- Création : UNIQUEMENT via place_order() (security definer).
-- Pas d'insert/update/delete direct pour le public → impossible
-- de gonfler les stats ou modifier une commande.
create policy "orders_admin_read" on public.orders
  for select using (public.is_admin());
create policy "orders_admin_update" on public.orders
  for update using (public.is_admin()) with check (public.is_admin());
create policy "orders_admin_delete" on public.orders
  for delete using (public.is_admin());

-- ---------- Profils clients ----------
create policy "profiles_admin_all" on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());
