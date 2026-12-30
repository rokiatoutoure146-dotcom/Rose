-- ============================================================
-- VESTA — Schéma Supabase (Phase B1)
-- À coller dans : Supabase Dashboard → SQL Editor → New query
-- ============================================================

-- ---------- Fonction utilitaire : est-ce un admin ? ----------
-- Retourne vrai si le JWT contient app_metadata.role = 'admin'
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
$$;

-- ============================================================
-- TABLES
-- Chaque entité = 1 ligne, avec les colonnes utiles indexées
-- et le reste du objet dans `data` (jsonb) pour une migration
-- 100 % fidèle des données existantes.
-- ============================================================

create table if not exists public.products (
  id text primary key,
  ref text not null,
  name text not null,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  data jsonb not null
);
create index if not exists products_published_idx on public.products (published);

create table if not exists public.categories (
  slug text primary key,
  name text not null,
  grp text not null,
  visible boolean not null default true,
  data jsonb not null
);

create table if not exists public.banners (
  id text primary key,
  position integer not null default 0,
  active boolean not null default true,
  data jsonb not null
);
create index if not exists banners_position_idx on public.banners (position);

create table if not exists public.promos (
  code text primary key,
  active boolean not null default true,
  data jsonb not null
);

create table if not exists public.reviews (
  id text primary key,
  product_id text not null,
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  data jsonb not null
);
create index if not exists reviews_product_idx on public.reviews (product_id);

create table if not exists public.settings (
  id text primary key default 'main',
  data jsonb not null
);

create table if not exists public.orders (
  id text primary key,
  created_at timestamptz not null default now(),
  status text not null default 'en_attente',
  user_id text,
  customer_name text,
  total integer not null default 0,
  data jsonb not null
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);

create table if not exists public.profiles (
  id text primary key,
  full_name text,
  email text,
  phone text,
  data jsonb not null
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

alter table public.products enable row level security;
alter table public.categories enable row level security;
alter table public.banners enable row level security;
alter table public.promos enable row level security;
alter table public.reviews enable row level security;
alter table public.settings enable row level security;
alter table public.orders enable row level security;
alter table public.profiles enable row level security;

-- Produits : public lit les publiés, admin tout lit/écrit
create policy "products_public_read" on public.products
  for select using (published or public.is_admin());
create policy "products_admin_insert" on public.products
  for insert with check (public.is_admin());
create policy "products_admin_update" on public.products
  for update using (public.is_admin()) with check (public.is_admin());
create policy "products_admin_delete" on public.products
  for delete using (public.is_admin());

-- Catégories : public lit les visibles
create policy "categories_public_read" on public.categories
  for select using (visible or public.is_admin());
create policy "categories_admin_write" on public.categories
  for all using (public.is_admin()) with check (public.is_admin());

-- Bannières : public lit les actives
create policy "banners_public_read" on public.banners
  for select using (active or public.is_admin());
create policy "banners_admin_write" on public.banners
  for all using (public.is_admin()) with check (public.is_admin());

-- Promos : public lit les actives
create policy "promos_public_read" on public.promos
  for select using (active or public.is_admin());
create policy "promos_admin_write" on public.promos
  for all using (public.is_admin()) with check (public.is_admin());

-- Avis : public lit les approuvés
create policy "reviews_public_read" on public.reviews
  for select using (approved or public.is_admin());
create policy "reviews_admin_write" on public.reviews
  for all using (public.is_admin()) with check (public.is_admin());
-- Les clients peuvent déposer un avis (en attente de modération)
create policy "reviews_public_insert" on public.reviews
  for insert with check (true);

-- Settings : la table de base est réservée à l'admin.
-- Le public passe par la vue settings_public (sans les champs sensibles).
create policy "settings_admin_all" on public.settings
  for all using (public.is_admin()) with check (public.is_admin());

create or replace view public.settings_public as
  select id,
         data - 'adminPasswordHash' - 'adminEmail' as data
  from public.settings
  where id = 'main';

grant select on public.settings_public to anon, authenticated;

-- Commandes : lecture admin uniquement ; n'importe qui peut créer
-- une commande (invité compris), jamais modifier/supprimer.
create policy "orders_admin_read" on public.orders
  for select using (public.is_admin());
create policy "orders_public_insert" on public.orders
  for insert with check (true);

-- Profils clients : admin tout lit ; un client (phase B5) lira les siens.
create policy "profiles_admin_all" on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

-- ============================================================
-- REALTIME : propagation instantanée vers tous les appareils
-- ============================================================
alter publication supabase_realtime add table public.products;
alter publication supabase_realtime add table public.categories;
alter publication supabase_realtime add table public.banners;
alter publication supabase_realtime add table public.promos;
alter publication supabase_realtime add table public.reviews;
alter publication supabase_realtime add table public.orders;

-- ============================================================
-- STORAGE : bucket public pour les images
-- ============================================================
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
