-- ============================================================
-- VESTA — SCRIPT 01 : TABLES + INDEX + CONTRAINTES
-- À exécuter UNE SEULE FOIS dans Supabase → SQL Editor
-- Ne supprime aucune donnée existante (create if not exists)
-- ============================================================

-- Fonction utilitaire : vrai si le JWT contient app_metadata.role = 'admin'
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
$$;

-- ---------- Produits ----------
create table if not exists public.products (
  id text primary key,
  ref text not null,
  name text not null,
  published boolean not null default true,
  created_at timestamptz not null default now(),
  data jsonb not null
);
create index if not exists products_published_idx on public.products (published);
create index if not exists products_ref_idx on public.products (upper(ref));

-- ---------- Variantes de stock (source de vérité pour les stocks) ----------
-- Une ligne par combinaison produit/couleur/taille
create table if not exists public.product_variants (
  product_id text not null references public.products(id) on delete cascade,
  color text not null,
  size text not null,
  stock integer not null default 0 check (stock >= 0),
  primary key (product_id, color, size)
);
create index if not exists product_variants_product_idx on public.product_variants (product_id);

-- ---------- Catégories ----------
create table if not exists public.categories (
  slug text primary key,
  name text not null,
  grp text not null,
  visible boolean not null default true,
  data jsonb not null
);

-- ---------- Bannières ----------
create table if not exists public.banners (
  id text primary key,
  position integer not null default 0,
  active boolean not null default true,
  data jsonb not null
);
create index if not exists banners_position_idx on public.banners (position);

-- ---------- Codes promo ----------
create table if not exists public.promos (
  code text primary key,
  active boolean not null default true,
  data jsonb not null
);

-- ---------- Avis clients ----------
create table if not exists public.reviews (
  id text primary key,
  product_id text not null,
  approved boolean not null default false,
  created_at timestamptz not null default now(),
  data jsonb not null
);
create index if not exists reviews_product_idx on public.reviews (product_id);
create index if not exists reviews_approved_idx on public.reviews (approved);

-- ---------- Paramètres (une seule ligne : 'main') ----------
create table if not exists public.settings (
  id text primary key default 'main',
  data jsonb not null
);

-- ---------- Commandes ----------
create table if not exists public.orders (
  id text primary key,
  created_at timestamptz not null default now(),
  status text not null default 'en_attente'
    check (status in ('en_attente','confirmee','en_preparation','expediee','livree','annulee')),
  user_id text,
  customer_name text,
  customer_phone text,
  total integer not null default 0,
  data jsonb not null
);
create index if not exists orders_created_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_user_idx on public.orders (user_id);

-- ---------- Comptes clients ----------
create table if not exists public.profiles (
  id text primary key,
  full_name text,
  email text,
  phone text,
  data jsonb not null
);
create index if not exists profiles_email_idx on public.profiles (lower(email));

-- ============================================================
-- VUE PUBLIQUE DES PARAMÈTRES
-- Expose tout SAUF les champs sensibles (hash admin, e-mail admin)
-- ============================================================
create or replace view public.settings_public as
  select id,
         data - 'adminPasswordHash' - 'adminEmail' as data
  from public.settings
  where id = 'main';

grant select on public.settings_public to anon, authenticated;
