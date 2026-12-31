-- ############################################################
-- VESTA — SCRIPT COMPLET UNIQUE (à exécuter UNE SEULE FOIS)
-- Contient : tables + fonctions + RLS + realtime + storage + données
-- Ordre interne : 01 → 02 → 03 → 04 → seed
-- ############################################################


-- ============================================================
-- PARTIE : 01-tables.sql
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

-- VUE PUBLIQUE DES PARAMÈTRES
-- Expose tout SAUF les champs sensibles (hash admin, e-mail admin)
create or replace view public.settings_public as
  select id,
         data - 'adminPasswordHash' - 'adminEmail' as data
  from public.settings
  where id = 'main';

grant select on public.settings_public to anon, authenticated;

-- ============================================================
-- PARTIE : 02-functions.sql
-- ============================================================


-- place_order : enregistre une commande ET décrémente les stocks
-- de façon atomique (transaction). Empêche les ventes en double
-- du même article par deux clients simultanés.
--
-- Paramètre : p_order = objet commande complet (jsonb),
-- construit côté client exactement comme aujourd'hui
-- (id, createdAt, userId, customer, items, subtotal,
--  deliveryMethod, deliveryFee, discount, promoCode, total,
--  status, history).
-- Retourne : { ok: true, orderId } ou { ok: false, message }
create or replace function public.place_order(p_order jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item jsonb;
  v_product_id text;
  v_color text;
  v_size text;
  v_qty integer;
  v_stock integer;
  v_product_name text;
  v_order_id text;
begin
  if p_order is null or p_order->'items' is null
     or jsonb_array_length(p_order->'items') = 0 then
    return jsonb_build_object('ok', false, 'message', 'Commande invalide.');
  end if;

  -- 1) Vérifier le stock de chaque article AVANT d'écrire
  for v_item in select * from jsonb_array_elements(p_order->'items') loop
    v_product_id := v_item->>'productId';
    v_color      := v_item->>'color';
    v_size       := v_item->>'size';
    v_qty        := coalesce((v_item->>'qty')::integer, 0);

    if v_qty <= 0 then
      return jsonb_build_object('ok', false, 'message', 'Quantité invalide.');
    end if;

    select pv.stock, p.name
      into v_stock, v_product_name
      from public.product_variants pv
      join public.products p on p.id = pv.product_id
     where pv.product_id = v_product_id
       and pv.color = v_color
       and pv.size = v_size;

    if v_stock is null then
      return jsonb_build_object('ok', false,
        'message', 'Variante indisponible pour ' || coalesce(v_product_name, 'un article') || '.');
    end if;
    if v_stock < v_qty then
      return jsonb_build_object('ok', false,
        'message', 'Stock insuffisant pour ' || v_product_name || ' (' || v_stock || ' disponible(s)).');
    end if;
  end loop;

  -- 2) Insérer la commande
  v_order_id := coalesce(p_order->>'id', 'VST-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(md5(random()::text), 1, 4)));

  insert into public.orders (id, created_at, status, user_id, customer_name, customer_phone, total, data)
  values (
    v_order_id,
    coalesce((p_order->>'createdAt')::timestamptz, now()),
    coalesce(p_order->>'status', 'en_attente'),
    nullif(p_order->>'userId', ''),
    p_order->'customer'->>'fullName',
    p_order->'customer'->>'phone',
    coalesce((p_order->>'total')::integer, 0),
    p_order || jsonb_build_object('id', v_order_id)
  );

  -- 3) Décrémenter les stocks (atomique : tout ou rien)
  for v_item in select * from jsonb_array_elements(p_order->'items') loop
    update public.product_variants
       set stock = stock - (v_item->>'qty')::integer
     where product_id = v_item->>'productId'
       and color = v_item->>'color'
       and size = v_item->>'size';
  end loop;

  -- 4) Mettre à jour le compteur "sold" dans products.data
  update public.products p
     set data = jsonb_set(
           p.data, '{sold}',
           to_jsonb(coalesce((p.data->>'sold')::integer, 0) + t.qty))
    from (
      select (it->>'productId') as pid, sum((it->>'qty')::integer) as qty
        from jsonb_array_elements(p_order->'items') it
       group by 1
    ) t
   where p.id = t.pid;

  return jsonb_build_object('ok', true, 'orderId', v_order_id);
end;
$$;

revoke all on function public.place_order(jsonb) from public;
grant execute on function public.place_order(jsonb) to anon, authenticated;

-- update_order_status : change le statut d'une commande,
-- ajoute l'entrée d'historique, et ajuste les stocks
-- (restock si annulation, re-décrément si annulation retirée).
-- Réservé à l'admin.
create or replace function public.update_order_status(p_order_id text, p_status text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_old text;
  v_item jsonb;
begin
  if not public.is_admin() then
    return jsonb_build_object('ok', false, 'message', 'Accès refusé.');
  end if;
  if p_status not in ('en_attente','confirmee','en_preparation','expediee','livree','annulee') then
    return jsonb_build_object('ok', false, 'message', 'Statut invalide.');
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'message', 'Commande introuvable.');
  end if;

  v_old := v_order.status;
  if v_old = p_status then
    return jsonb_build_object('ok', true);
  end if;

  -- Mettre à jour statut + historique
  update public.orders
     set status = p_status,
         data = jsonb_set(
                  jsonb_set(data, '{status}', to_jsonb(p_status)),
                  '{history}',
                  coalesce(data->'history', '[]'::jsonb)
                    || jsonb_build_object('status', p_status, 'date', now()::text))
   where id = p_order_id;

  -- Ajustement des stocks
  if p_status = 'annulee' and v_old <> 'annulee' then
    -- annulation → remettre le stock
    for v_item in select * from jsonb_array_elements(v_order.data->'items') loop
      update public.product_variants
         set stock = stock + (v_item->>'qty')::integer
       where product_id = v_item->>'productId'
         and color = v_item->>'color'
         and size = v_item->>'size';
    end loop;
    update public.products p
       set data = jsonb_set(p.data, '{sold}',
             to_jsonb(greatest(0, coalesce((p.data->>'sold')::integer,0)
               - (select sum((it->>'qty')::integer)
                    from jsonb_array_elements(v_order.data->'items') it
                   where it->>'productId' = p.id))))
     where p.id in (select it->>'productId' from jsonb_array_elements(v_order.data->'items') it);
  elsif v_old = 'annulee' and p_status <> 'annulee' then
    -- annulation retirée → re-décrémenter (plancher 0)
    for v_item in select * from jsonb_array_elements(v_order.data->'items') loop
      update public.product_variants
         set stock = greatest(0, stock - (v_item->>'qty')::integer)
       where product_id = v_item->>'productId'
         and color = v_item->>'color'
         and size = v_item->>'size';
    end loop;
    update public.products p
       set data = jsonb_set(p.data, '{sold}',
             to_jsonb(coalesce((p.data->>'sold')::integer,0)
               + (select sum((it->>'qty')::integer)
                    from jsonb_array_elements(v_order.data->'items') it
                   where it->>'productId' = p.id)))
     where p.id in (select it->>'productId' from jsonb_array_elements(v_order.data->'items') it);
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.update_order_status(text, text) from public;
grant execute on function public.update_order_status(text, text) to authenticated;

-- ============================================================
-- PARTIE : 03-rls.sql
-- ============================================================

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

-- ============================================================
-- PARTIE : 04-realtime-storage.sql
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

-- ============================================================
-- PARTIE : seed.sql
-- ============================================================


begin;

insert into public.products (id, ref, name, published, created_at, data)
select * from (values
  ('p01', 'VST-RB-001', 'Robe satin Éclat', true, '2026-12-20T10:00:00.000Z', '{"id":"p01","ref":"VST-RB-001","name":"Robe satin Éclat","description":"Une robe longue en satin fluide aux fines bretelles, pensée pour vos soirées et cérémonies. Sa coupe près du corps s''évase délicatement pour un mouvement élégant.","details":["Satin polyester premium","Doublure intérieure","Fermeture invisible au dos","Lavage délicat à 30°C"],"price":35000,"salePrice":28000,"categories":["robes"],"audience":["femme"],"mannequin":[{"section":"femmes","slot":"dress","order":1}],"images":["/images/products/robe-satin-fuchsia.jpg","/images/products/robe-satin-fuchsia-2.jpg"],"colors":[{"name":"Fuchsia","hex":"#F72585","images":["/images/products/robe-satin-fuchsia.jpg","/images/products/robe-satin-fuchsia-2.jpg"]},{"name":"Violet","hex":"#5421A8"}],"sizeType":"vetement","variants":[{"color":"Fuchsia","size":"XS","stock":7},{"color":"Fuchsia","size":"S","stock":1},{"color":"Fuchsia","size":"M","stock":4},{"color":"Fuchsia","size":"L","stock":7},{"color":"Fuchsia","size":"XL","stock":1},{"color":"Violet","size":"XS","stock":3},{"color":"Violet","size":"S","stock":6},{"color":"Violet","size":"M","stock":0},{"color":"Violet","size":"L","stock":3},{"color":"Violet","size":"XL","stock":6}],"published":true,"isNew":true,"trending":true,"coupDeCoeur":true,"sold":48,"createdAt":"2026-12-20T10:00:00.000Z"}'::jsonb),
  ('p02', 'VST-RB-002', 'Robe midi fleurie Jardin', true, '2026-12-18T10:00:00.000Z', '{"id":"p02","ref":"VST-RB-002","name":"Robe midi fleurie Jardin","description":"Robe portefeuille mi-longue imprimée de petites fleurs, légère et lumineuse pour toutes vos journées.","details":["Viscose respirante","Ceinture à nouer","Manches courtes","Lavage à 30°C"],"price":22000,"salePrice":null,"categories":["robes"],"audience":["femme"],"mannequin":[{"section":"femmes","slot":"dress","order":2}],"images":["/images/products/robe-midi-fleurie.jpg"],"colors":[{"name":"Blanc","hex":"#FFFFFF"},{"name":"Rose clair","hex":"#F5A6D4","images":["/images/products/robe-midi-fleurie.jpg"]}],"sizeType":"vetement","variants":[{"color":"Blanc","size":"S","stock":5},{"color":"Blanc","size":"M","stock":8},{"color":"Blanc","size":"L","stock":2},{"color":"Blanc","size":"XL","stock":5},{"color":"Rose clair","size":"S","stock":1},{"color":"Rose clair","size":"M","stock":4},{"color":"Rose clair","size":"L","stock":7},{"color":"Rose clair","size":"XL","stock":1}],"published":true,"isNew":true,"trending":false,"coupDeCoeur":false,"sold":31,"createdAt":"2026-12-18T10:00:00.000Z"}'::jsonb),
  ('p03', 'VST-EN-003', 'Ensemble tailleur Lilas', true, '2026-12-10T10:00:00.000Z', '{"id":"p03","ref":"VST-EN-003","name":"Ensemble tailleur Lilas","description":"Blazer oversize et pantalon large assortis. Un ensemble moderne et affirmé pour le bureau comme pour les sorties.","details":["Crêpe stretch","Blazer doublé","Pantalon taille haute","Nettoyage à sec conseillé"],"price":45000,"salePrice":null,"categories":["ensembles"],"audience":["femme"],"mannequin":[{"section":"femmes","slot":"dress","order":3}],"images":["/images/products/ensemble-tailleur-lilas.jpg"],"colors":[{"name":"Lilas","hex":"#B39DDB","images":["/images/products/ensemble-tailleur-lilas.jpg"]},{"name":"Noir","hex":"#24212A"}],"sizeType":"vetement","variants":[{"color":"Lilas","size":"S","stock":3},{"color":"Lilas","size":"M","stock":6},{"color":"Lilas","size":"L","stock":0},{"color":"Lilas","size":"XL","stock":3},{"color":"Lilas","size":"XXL","stock":6},{"color":"Noir","size":"S","stock":8},{"color":"Noir","size":"M","stock":2},{"color":"Noir","size":"L","stock":5},{"color":"Noir","size":"XL","stock":8},{"color":"Noir","size":"XXL","stock":2}],"published":true,"isNew":false,"trending":true,"coupDeCoeur":false,"sold":22,"createdAt":"2026-12-10T10:00:00.000Z"}'::jsonb),
  ('p04', 'VST-TS-004', 'T-shirt oversize VESTA', true, '2026-11-02T10:00:00.000Z', '{"id":"p04","ref":"VST-TS-004","name":"T-shirt oversize VESTA","description":"Le basique incontournable en coton épais, brodé du V signature VESTA. Coupe ample et confortable.","details":["100 % coton 220 g/m²","Broderie poitrine","Coupe oversize","Lavage à 40°C"],"price":9500,"salePrice":null,"categories":["t-shirts"],"audience":["femme","homme"],"mannequin":[{"section":"hommes","slot":"top","order":3},{"section":"femmes","slot":"top","order":5}],"images":["/images/products/tshirt-oversize-blanc.jpg"],"colors":[{"name":"Blanc","hex":"#FFFFFF","images":["/images/products/tshirt-oversize-blanc.jpg"]},{"name":"Noir","hex":"#24212A"},{"name":"Rose clair","hex":"#F5A6D4"}],"sizeType":"vetement","variants":[{"color":"Blanc","size":"XS","stock":1},{"color":"Blanc","size":"S","stock":4},{"color":"Blanc","size":"M","stock":7},{"color":"Blanc","size":"L","stock":1},{"color":"Blanc","size":"XL","stock":4},{"color":"Blanc","size":"XXL","stock":7},{"color":"Noir","size":"XS","stock":6},{"color":"Noir","size":"S","stock":0},{"color":"Noir","size":"M","stock":3},{"color":"Noir","size":"L","stock":6},{"color":"Noir","size":"XL","stock":0},{"color":"Noir","size":"XXL","stock":3},{"color":"Rose clair","size":"XS","stock":2},{"color":"Rose clair","size":"S","stock":5},{"color":"Rose clair","size":"M","stock":8},{"color":"Rose clair","size":"L","stock":2},{"color":"Rose clair","size":"XL","stock":5},{"color":"Rose clair","size":"XXL","stock":8}],"published":true,"isNew":false,"trending":false,"coupDeCoeur":false,"sold":96,"createdAt":"2026-11-02T10:00:00.000Z"}'::jsonb),
  ('p05', 'VST-CH-005', 'Chemise en lin Ciel', true, '2026-11-20T10:00:00.000Z', '{"id":"p05","ref":"VST-CH-005","name":"Chemise en lin Ciel","description":"Chemise en lin naturel, légère et respirante, idéale pour la chaleur de Bamako avec une allure soignée.","details":["100 % lin","Col classique","Boutons nacrés","Lavage à 30°C"],"price":18500,"salePrice":15000,"categories":["chemises"],"audience":["homme"],"mannequin":[{"section":"hommes","slot":"top","order":1}],"images":["/images/products/chemise-lin-bleu.jpg"],"colors":[{"name":"Bleu ciel","hex":"#87CEFA","images":["/images/products/chemise-lin-bleu.jpg"]},{"name":"Blanc","hex":"#FFFFFF"}],"sizeType":"vetement","variants":[{"color":"Bleu ciel","size":"S","stock":8},{"color":"Bleu ciel","size":"M","stock":2},{"color":"Bleu ciel","size":"L","stock":5},{"color":"Bleu ciel","size":"XL","stock":8},{"color":"Bleu ciel","size":"XXL","stock":2},{"color":"Blanc","size":"S","stock":4},{"color":"Blanc","size":"M","stock":7},{"color":"Blanc","size":"L","stock":1},{"color":"Blanc","size":"XL","stock":4},{"color":"Blanc","size":"XXL","stock":7}],"published":true,"isNew":false,"trending":false,"coupDeCoeur":false,"sold":40,"createdAt":"2026-11-20T10:00:00.000Z"}'::jsonb),
  ('p06', 'VST-PA-006', 'Pantalon large taille haute', true, '2026-10-28T10:00:00.000Z', '{"id":"p06","ref":"VST-PA-006","name":"Pantalon large taille haute","description":"Pantalon fluide à jambes larges qui allonge la silhouette. Se porte aussi bien avec des baskets que des talons.","details":["Polyester recyclé","Plis marqués","Poches latérales","Lavage à 30°C"],"price":19000,"salePrice":null,"categories":["pantalons"],"audience":["femme"],"mannequin":[{"section":"femmes","slot":"bottom","order":1}],"images":["/images/products/pantalon-large-beige.jpg"],"colors":[{"name":"Beige","hex":"#D8C3A5","images":["/images/products/pantalon-large-beige.jpg"]},{"name":"Noir","hex":"#24212A"}],"sizeType":"vetement","variants":[{"color":"Beige","size":"XS","stock":6},{"color":"Beige","size":"S","stock":0},{"color":"Beige","size":"M","stock":3},{"color":"Beige","size":"L","stock":6},{"color":"Beige","size":"XL","stock":0},{"color":"Noir","size":"XS","stock":2},{"color":"Noir","size":"S","stock":5},{"color":"Noir","size":"M","stock":8},{"color":"Noir","size":"L","stock":2},{"color":"Noir","size":"XL","stock":5}],"published":true,"isNew":false,"trending":false,"coupDeCoeur":false,"sold":27,"createdAt":"2026-10-28T10:00:00.000Z"}'::jsonb),
  ('p07', 'VST-JU-007', 'Jupe plissée poudrée', true, '2026-12-22T10:00:00.000Z', '{"id":"p07","ref":"VST-JU-007","name":"Jupe plissée poudrée","description":"Jupe midi plissée au tombé aérien, taille élastiquée pour un confort absolu.","details":["Mousseline plissée","Taille élastique","Doublure courte","Lavage délicat"],"price":16500,"salePrice":null,"categories":["jupes"],"audience":["femme"],"mannequin":[{"section":"femmes","slot":"bottom","order":2}],"images":["/images/products/jupe-plissee-rose.jpg"],"colors":[{"name":"Rose clair","hex":"#F5A6D4","images":["/images/products/jupe-plissee-rose.jpg"]},{"name":"Lilas","hex":"#B39DDB"}],"sizeType":"vetement","variants":[{"color":"Rose clair","size":"XS","stock":4},{"color":"Rose clair","size":"S","stock":7},{"color":"Rose clair","size":"M","stock":1},{"color":"Rose clair","size":"L","stock":4},{"color":"Lilas","size":"XS","stock":0},{"color":"Lilas","size":"S","stock":3},{"color":"Lilas","size":"M","stock":6},{"color":"Lilas","size":"L","stock":0}],"published":true,"isNew":true,"trending":false,"coupDeCoeur":false,"sold":18,"createdAt":"2026-12-22T10:00:00.000Z"}'::jsonb),
  ('p08', 'VST-VE-008', 'Veste en jean classique', true, '2026-10-15T10:00:00.000Z', '{"id":"p08","ref":"VST-VE-008","name":"Veste en jean classique","description":"La veste en denim intemporelle, coupe droite et finitions surpiquées. Un essentiel de la garde-robe.","details":["Denim 100 % coton","Boutons métalliques","4 poches","Lavage à 30°C sur l’envers"],"price":27000,"salePrice":22500,"categories":["vestes"],"audience":["homme"],"mannequin":[{"section":"hommes","slot":"top","order":2}],"images":["/images/products/veste-jean-homme.jpg"],"colors":[{"name":"Bleu jean","hex":"#4A6FA5","images":["/images/products/veste-jean-homme.jpg"]}],"sizeType":"vetement","variants":[{"color":"Bleu jean","size":"S","stock":2},{"color":"Bleu jean","size":"M","stock":5},{"color":"Bleu jean","size":"L","stock":8},{"color":"Bleu jean","size":"XL","stock":2},{"color":"Bleu jean","size":"XXL","stock":5}],"published":true,"isNew":false,"trending":false,"coupDeCoeur":false,"sold":35,"createdAt":"2026-10-15T10:00:00.000Z"}'::jsonb),
  ('p09', 'VST-CS-009', 'Escarpins daim Fuchsia', true, '2026-12-05T10:00:00.000Z', '{"id":"p09","ref":"VST-CS-009","name":"Escarpins daim Fuchsia","description":"Escarpins à bout pointu en suédine douce, talon de 8 cm. La touche audacieuse de vos tenues.","details":["Suédine premium","Talon 8 cm","Semelle intérieure rembourrée","Fabriqués avec soin"],"price":32000,"salePrice":null,"categories":["chaussures"],"audience":["femme"],"mannequin":[{"section":"femmes","slot":"shoes","order":1}],"images":["/images/products/escarpins-fuchsia.jpg"],"colors":[{"name":"Fuchsia","hex":"#F72585","images":["/images/products/escarpins-fuchsia.jpg"]},{"name":"Noir","hex":"#24212A"}],"sizeType":"pointure","variants":[{"color":"Fuchsia","size":"36","stock":0},{"color":"Fuchsia","size":"37","stock":3},{"color":"Fuchsia","size":"38","stock":6},{"color":"Fuchsia","size":"39","stock":0},{"color":"Fuchsia","size":"40","stock":3},{"color":"Fuchsia","size":"41","stock":6},{"color":"Noir","size":"36","stock":5},{"color":"Noir","size":"37","stock":8},{"color":"Noir","size":"38","stock":2},{"color":"Noir","size":"39","stock":5},{"color":"Noir","size":"40","stock":8},{"color":"Noir","size":"41","stock":2}],"published":true,"isNew":false,"trending":true,"coupDeCoeur":true,"sold":29,"createdAt":"2026-12-05T10:00:00.000Z"}'::jsonb),
  ('p10', 'VST-CS-010', 'Baskets cuir blanc', true, '2026-09-30T10:00:00.000Z', '{"id":"p10","ref":"VST-CS-010","name":"Baskets cuir blanc","description":"Baskets minimalistes en cuir lisse, semelle confortable cousue. Elles s’accordent avec tout.","details":["Cuir pleine fleur","Semelle caoutchouc","Doublure respirante","Unisexe"],"price":29000,"salePrice":null,"categories":["chaussures"],"audience":["femme","homme"],"mannequin":[{"section":"hommes","slot":"shoes","order":1},{"section":"femmes","slot":"shoes","order":3},{"section":"enfants","slot":"shoes","order":1}],"images":["/images/products/baskets-cuir-blanc.jpg","/images/products/baskets-cuir-blanc-2.jpg"],"colors":[{"name":"Blanc","hex":"#FFFFFF","images":["/images/products/baskets-cuir-blanc.jpg","/images/products/baskets-cuir-blanc-2.jpg"]}],"sizeType":"pointure","variants":[{"color":"Blanc","size":"37","stock":7},{"color":"Blanc","size":"38","stock":1},{"color":"Blanc","size":"39","stock":4},{"color":"Blanc","size":"40","stock":7},{"color":"Blanc","size":"41","stock":1},{"color":"Blanc","size":"42","stock":4},{"color":"Blanc","size":"43","stock":7},{"color":"Blanc","size":"44","stock":1},{"color":"Blanc","size":"45","stock":4}],"published":true,"isNew":false,"trending":false,"coupDeCoeur":false,"sold":61,"createdAt":"2026-09-30T10:00:00.000Z"}'::jsonb),
  ('p11', 'VST-SA-011', 'Sac cuir Iris', true, '2026-12-01T10:00:00.000Z', '{"id":"p11","ref":"VST-SA-011","name":"Sac cuir Iris","description":"Sac à main structuré à poignée, fermoir doré et doublure satinée rose. Spacieux et raffiné.","details":["Cuir grainé","Bandoulière amovible","Doublure satin","Dimensions 28 × 20 × 12 cm"],"price":42000,"salePrice":36000,"categories":["sacs"],"audience":["femme"],"mannequin":[{"section":"femmes","slot":"bag","order":1}],"images":["/images/products/sac-cuir-violet.jpg","/images/products/sac-cuir-violet-2.jpg"],"colors":[{"name":"Violet","hex":"#5421A8","images":["/images/products/sac-cuir-violet.jpg","/images/products/sac-cuir-violet-2.jpg"]},{"name":"Noir","hex":"#24212A"}],"sizeType":"unique","variants":[{"color":"Violet","size":"TU","stock":5},{"color":"Noir","size":"TU","stock":1}],"published":true,"isNew":false,"trending":true,"coupDeCoeur":true,"sold":33,"createdAt":"2026-12-01T10:00:00.000Z"}'::jsonb),
  ('p12', 'VST-BJ-012', 'Collier doré pendentif rose', true, '2026-12-15T10:00:00.000Z', '{"id":"p12","ref":"VST-BJ-012","name":"Collier doré pendentif rose","description":"Fine chaîne dorée ornée d’une pierre rose délicate. Le bijou du quotidien qui illumine le cou.","details":["Laiton doré à l’or fin","Longueur 45 cm","Fermoir mousqueton","Livré dans son écrin"],"price":14000,"salePrice":null,"categories":["bijoux"],"audience":["femme"],"mannequin":[{"section":"femmes","slot":"jewelry","order":1}],"images":["/images/products/collier-dore.jpg"],"colors":[{"name":"Doré","hex":"#D4AF37","images":["/images/products/collier-dore.jpg"]}],"sizeType":"unique","variants":[{"color":"Doré","size":"TU","stock":3}],"published":true,"isNew":true,"trending":false,"coupDeCoeur":false,"sold":44,"createdAt":"2026-12-15T10:00:00.000Z"}'::jsonb),
  ('p13', 'VST-MO-013', 'Montre dorée classique', true, '2026-08-12T10:00:00.000Z', '{"id":"p13","ref":"VST-MO-013","name":"Montre dorée classique","description":"Montre élégante au cadran blanc et boîtier doré, bracelet en cuir. Un classique à offrir ou à s’offrir.","details":["Mouvement quartz","Étanche 3 ATM","Bracelet cuir","Garantie 1 an"],"price":38000,"salePrice":null,"categories":["montres"],"audience":["femme","homme"],"mannequin":[{"section":"hommes","slot":"accessory","order":1},{"section":"femmes","slot":"accessory","order":1}],"images":["/images/products/montre-doree.jpg"],"colors":[{"name":"Marron","hex":"#7B5134","images":["/images/products/montre-doree.jpg"]},{"name":"Noir","hex":"#24212A"}],"sizeType":"unique","variants":[{"color":"Marron","size":"TU","stock":1},{"color":"Noir","size":"TU","stock":6}],"published":true,"isNew":false,"trending":false,"coupDeCoeur":false,"sold":19,"createdAt":"2026-08-12T10:00:00.000Z"}'::jsonb),
  ('p14', 'VST-AC-014', 'Lunettes de soleil Œil-de-chat', true, '2026-10-05T10:00:00.000Z', '{"id":"p14","ref":"VST-AC-014","name":"Lunettes de soleil Œil-de-chat","description":"Monture œil-de-chat oversize et verres dégradés. Protection UV400 pour un style rétro chic.","details":["Protection UV400","Monture acétate","Étui inclus","Unisexe"],"price":12000,"salePrice":9000,"categories":["accessoires"],"audience":["femme","homme"],"mannequin":[{"section":"hommes","slot":"accessory","order":2},{"section":"femmes","slot":"accessory","order":2},{"section":"enfants","slot":"accessory","order":1}],"images":["/images/products/lunettes-soleil.jpg"],"colors":[{"name":"Noir","hex":"#24212A","images":["/images/products/lunettes-soleil.jpg"]}],"sizeType":"unique","variants":[{"color":"Noir","size":"TU","stock":8}],"published":true,"isNew":false,"trending":false,"coupDeCoeur":false,"sold":52,"createdAt":"2026-10-05T10:00:00.000Z"}'::jsonb),
  ('p15', 'VST-RB-015', 'Robe de fête en tulle', true, '2026-12-12T10:00:00.000Z', '{"id":"p15","ref":"VST-RB-015","name":"Robe de fête en tulle","description":"Robe princesse en tulle léger avec nœud satiné à la taille, pour les anniversaires et cérémonies des petites.","details":["Tulle doux","Doublure coton","Nœud satin","Tailles enfant XS (4 ans) à M (10 ans)"],"price":17500,"salePrice":null,"categories":["robes"],"audience":["enfant"],"mannequin":[{"section":"enfants","slot":"dress","order":1}],"images":["/images/products/robe-enfant-tulle.jpg"],"colors":[{"name":"Rose clair","hex":"#F5A6D4","images":["/images/products/robe-enfant-tulle.jpg"]}],"sizeType":"vetement","variants":[{"color":"Rose clair","size":"XS","stock":6},{"color":"Rose clair","size":"S","stock":0},{"color":"Rose clair","size":"M","stock":3}],"published":true,"isNew":true,"trending":false,"coupDeCoeur":false,"sold":14,"createdAt":"2026-12-12T10:00:00.000Z"}'::jsonb),
  ('p16', 'VST-EN-016', 'Ensemble garçon chemise & short', true, '2026-11-08T10:00:00.000Z', '{"id":"p16","ref":"VST-EN-016","name":"Ensemble garçon chemise & short","description":"Chemisette bleu ciel et short assorti, un ensemble frais et chic pour les garçons.","details":["Coton léger","Short à taille élastique","Tailles enfant XS (4 ans) à M (10 ans)","Lavage à 30°C"],"price":14500,"salePrice":12000,"categories":["ensembles"],"audience":["enfant"],"mannequin":[{"section":"enfants","slot":"dress","order":2}],"images":["/images/products/ensemble-enfant-garcon.jpg"],"colors":[{"name":"Bleu ciel","hex":"#87CEFA","images":["/images/mannequins/mannequin-enfant-ensemble.jpg","/images/products/ensemble-enfant-garcon.jpg"]}],"sizeType":"vetement","variants":[{"color":"Bleu ciel","size":"XS","stock":4},{"color":"Bleu ciel","size":"S","stock":7},{"color":"Bleu ciel","size":"M","stock":1}],"published":true,"isNew":false,"trending":false,"coupDeCoeur":false,"sold":12,"createdAt":"2026-11-08T10:00:00.000Z"}'::jsonb),
  ('p17', 'VST-BJ-017', 'Boucles d’oreilles perles', true, '2026-11-25T10:00:00.000Z', '{"id":"p17","ref":"VST-BJ-017","name":"Boucles d’oreilles perles","description":"Pendants dorés ornés de perles nacrées. Une élégance discrète, du jour au soir.","details":["Laiton doré","Perles d’imitation nacrées","Hypoallergénique","Livrées dans leur écrin"],"price":11000,"salePrice":null,"categories":["bijoux"],"audience":["femme"],"mannequin":[{"section":"femmes","slot":"jewelry","order":2}],"images":["/images/products/boucles-perles.jpg"],"colors":[{"name":"Doré","hex":"#D4AF37","images":["/images/products/boucles-perles.jpg"]}],"sizeType":"unique","variants":[{"color":"Doré","size":"TU","stock":2}],"published":true,"isNew":false,"trending":false,"coupDeCoeur":true,"sold":38,"createdAt":"2026-11-25T10:00:00.000Z"}'::jsonb),
  ('p18', 'VST-EN-018', 'Grand boubou bazin riche', true, '2026-12-24T10:00:00.000Z', '{"id":"p18","ref":"VST-EN-018","name":"Grand boubou bazin riche","description":"Grand boubou en bazin riche teint à la main et finement brodé. L’élégance malienne dans toute sa splendeur.","details":["Bazin riche premium","Broderie artisanale","Pantalon assorti inclus","Nettoyage à sec conseillé"],"price":65000,"salePrice":null,"categories":["ensembles"],"audience":["homme"],"mannequin":[{"section":"hommes","slot":"dress","order":1}],"images":["/images/products/boubou-bazin.jpg"],"colors":[{"name":"Violet","hex":"#5421A8","images":["/images/products/boubou-bazin.jpg"]},{"name":"Bleu ciel","hex":"#87CEFA"}],"sizeType":"vetement","variants":[{"color":"Violet","size":"M","stock":0},{"color":"Violet","size":"L","stock":3},{"color":"Violet","size":"XL","stock":6},{"color":"Violet","size":"XXL","stock":0},{"color":"Bleu ciel","size":"M","stock":5},{"color":"Bleu ciel","size":"L","stock":8},{"color":"Bleu ciel","size":"XL","stock":2},{"color":"Bleu ciel","size":"XXL","stock":5}],"published":true,"isNew":false,"trending":true,"coupDeCoeur":true,"sold":21,"createdAt":"2026-12-24T10:00:00.000Z"}'::jsonb),
  ('p19', 'VST-CS-019', 'Sandales plates dorées', true, '2026-12-19T10:00:00.000Z', '{"id":"p19","ref":"VST-CS-019","name":"Sandales plates dorées","description":"Sandales à brides fines en cuir métallisé, légères et lumineuses pour toutes vos sorties.","details":["Cuir métallisé","Semelle souple","Boucle réglable","Fabriquées avec soin"],"price":15500,"salePrice":null,"categories":["chaussures"],"audience":["femme"],"mannequin":[{"section":"femmes","slot":"shoes","order":2}],"images":["/images/products/sandales-dorees.jpg"],"colors":[{"name":"Doré","hex":"#D4AF37","images":["/images/products/sandales-dorees.jpg"]}],"sizeType":"pointure","variants":[{"color":"Doré","size":"36","stock":7},{"color":"Doré","size":"37","stock":1},{"color":"Doré","size":"38","stock":4},{"color":"Doré","size":"39","stock":7},{"color":"Doré","size":"40","stock":1},{"color":"Doré","size":"41","stock":4}],"published":true,"isNew":true,"trending":false,"coupDeCoeur":false,"sold":25,"createdAt":"2026-12-19T10:00:00.000Z"}'::jsonb)
) as v(id, ref, name, published, created_at, data)
where not exists (select 1 from public.products);

insert into public.product_variants (product_id, color, size, stock)
select * from (values
  ('p01', 'Fuchsia', 'XS', 7),
  ('p01', 'Fuchsia', 'S', 1),
  ('p01', 'Fuchsia', 'M', 4),
  ('p01', 'Fuchsia', 'L', 7),
  ('p01', 'Fuchsia', 'XL', 1),
  ('p01', 'Violet', 'XS', 3),
  ('p01', 'Violet', 'S', 6),
  ('p01', 'Violet', 'M', 0),
  ('p01', 'Violet', 'L', 3),
  ('p01', 'Violet', 'XL', 6),
  ('p02', 'Blanc', 'S', 5),
  ('p02', 'Blanc', 'M', 8),
  ('p02', 'Blanc', 'L', 2),
  ('p02', 'Blanc', 'XL', 5),
  ('p02', 'Rose clair', 'S', 1),
  ('p02', 'Rose clair', 'M', 4),
  ('p02', 'Rose clair', 'L', 7),
  ('p02', 'Rose clair', 'XL', 1),
  ('p03', 'Lilas', 'S', 3),
  ('p03', 'Lilas', 'M', 6),
  ('p03', 'Lilas', 'L', 0),
  ('p03', 'Lilas', 'XL', 3),
  ('p03', 'Lilas', 'XXL', 6),
  ('p03', 'Noir', 'S', 8),
  ('p03', 'Noir', 'M', 2),
  ('p03', 'Noir', 'L', 5),
  ('p03', 'Noir', 'XL', 8),
  ('p03', 'Noir', 'XXL', 2),
  ('p04', 'Blanc', 'XS', 1),
  ('p04', 'Blanc', 'S', 4),
  ('p04', 'Blanc', 'M', 7),
  ('p04', 'Blanc', 'L', 1),
  ('p04', 'Blanc', 'XL', 4),
  ('p04', 'Blanc', 'XXL', 7),
  ('p04', 'Noir', 'XS', 6),
  ('p04', 'Noir', 'S', 0),
  ('p04', 'Noir', 'M', 3),
  ('p04', 'Noir', 'L', 6),
  ('p04', 'Noir', 'XL', 0),
  ('p04', 'Noir', 'XXL', 3),
  ('p04', 'Rose clair', 'XS', 2),
  ('p04', 'Rose clair', 'S', 5),
  ('p04', 'Rose clair', 'M', 8),
  ('p04', 'Rose clair', 'L', 2),
  ('p04', 'Rose clair', 'XL', 5),
  ('p04', 'Rose clair', 'XXL', 8),
  ('p05', 'Bleu ciel', 'S', 8),
  ('p05', 'Bleu ciel', 'M', 2),
  ('p05', 'Bleu ciel', 'L', 5),
  ('p05', 'Bleu ciel', 'XL', 8),
  ('p05', 'Bleu ciel', 'XXL', 2),
  ('p05', 'Blanc', 'S', 4),
  ('p05', 'Blanc', 'M', 7),
  ('p05', 'Blanc', 'L', 1),
  ('p05', 'Blanc', 'XL', 4),
  ('p05', 'Blanc', 'XXL', 7),
  ('p06', 'Beige', 'XS', 6),
  ('p06', 'Beige', 'S', 0),
  ('p06', 'Beige', 'M', 3),
  ('p06', 'Beige', 'L', 6),
  ('p06', 'Beige', 'XL', 0),
  ('p06', 'Noir', 'XS', 2),
  ('p06', 'Noir', 'S', 5),
  ('p06', 'Noir', 'M', 8),
  ('p06', 'Noir', 'L', 2),
  ('p06', 'Noir', 'XL', 5),
  ('p07', 'Rose clair', 'XS', 4),
  ('p07', 'Rose clair', 'S', 7),
  ('p07', 'Rose clair', 'M', 1),
  ('p07', 'Rose clair', 'L', 4),
  ('p07', 'Lilas', 'XS', 0),
  ('p07', 'Lilas', 'S', 3),
  ('p07', 'Lilas', 'M', 6),
  ('p07', 'Lilas', 'L', 0),
  ('p08', 'Bleu jean', 'S', 2),
  ('p08', 'Bleu jean', 'M', 5),
  ('p08', 'Bleu jean', 'L', 8),
  ('p08', 'Bleu jean', 'XL', 2),
  ('p08', 'Bleu jean', 'XXL', 5),
  ('p09', 'Fuchsia', '36', 0),
  ('p09', 'Fuchsia', '37', 3),
  ('p09', 'Fuchsia', '38', 6),
  ('p09', 'Fuchsia', '39', 0),
  ('p09', 'Fuchsia', '40', 3),
  ('p09', 'Fuchsia', '41', 6),
  ('p09', 'Noir', '36', 5),
  ('p09', 'Noir', '37', 8),
  ('p09', 'Noir', '38', 2),
  ('p09', 'Noir', '39', 5),
  ('p09', 'Noir', '40', 8),
  ('p09', 'Noir', '41', 2),
  ('p10', 'Blanc', '37', 7),
  ('p10', 'Blanc', '38', 1),
  ('p10', 'Blanc', '39', 4),
  ('p10', 'Blanc', '40', 7),
  ('p10', 'Blanc', '41', 1),
  ('p10', 'Blanc', '42', 4),
  ('p10', 'Blanc', '43', 7),
  ('p10', 'Blanc', '44', 1),
  ('p10', 'Blanc', '45', 4),
  ('p11', 'Violet', 'TU', 5),
  ('p11', 'Noir', 'TU', 1),
  ('p12', 'Doré', 'TU', 3),
  ('p13', 'Marron', 'TU', 1),
  ('p13', 'Noir', 'TU', 6),
  ('p14', 'Noir', 'TU', 8),
  ('p15', 'Rose clair', 'XS', 6),
  ('p15', 'Rose clair', 'S', 0),
  ('p15', 'Rose clair', 'M', 3),
  ('p16', 'Bleu ciel', 'XS', 4),
  ('p16', 'Bleu ciel', 'S', 7),
  ('p16', 'Bleu ciel', 'M', 1),
  ('p17', 'Doré', 'TU', 2),
  ('p18', 'Violet', 'M', 0),
  ('p18', 'Violet', 'L', 3),
  ('p18', 'Violet', 'XL', 6),
  ('p18', 'Violet', 'XXL', 0),
  ('p18', 'Bleu ciel', 'M', 5),
  ('p18', 'Bleu ciel', 'L', 8),
  ('p18', 'Bleu ciel', 'XL', 2),
  ('p18', 'Bleu ciel', 'XXL', 5),
  ('p19', 'Doré', '36', 7),
  ('p19', 'Doré', '37', 1),
  ('p19', 'Doré', '38', 4),
  ('p19', 'Doré', '39', 7),
  ('p19', 'Doré', '40', 1),
  ('p19', 'Doré', '41', 4)
) as v(product_id, color, size, stock)
where not exists (select 1 from public.product_variants);

insert into public.categories (slug, name, grp, visible, data)
select * from (values
  ('femme', 'Femme', 'audience', true, '{"slug":"femme","name":"Femme","group":"audience","image":"/images/products/robe-satin-fuchsia.jpg","visible":true}'::jsonb),
  ('homme', 'Homme', 'audience', true, '{"slug":"homme","name":"Homme","group":"audience","image":"/images/products/chemise-lin-bleu.jpg","visible":true}'::jsonb),
  ('enfant', 'Enfant', 'audience', true, '{"slug":"enfant","name":"Enfant","group":"audience","image":"/images/products/robe-enfant-tulle.jpg","visible":true}'::jsonb),
  ('robes', 'Robes', 'vetements', true, '{"slug":"robes","name":"Robes","group":"vetements","image":"/images/products/robe-midi-fleurie.jpg","visible":true}'::jsonb),
  ('ensembles', 'Ensembles', 'vetements', true, '{"slug":"ensembles","name":"Ensembles","group":"vetements","image":"/images/products/ensemble-tailleur-lilas.jpg","visible":true}'::jsonb),
  ('t-shirts', 'T-shirts', 'vetements', true, '{"slug":"t-shirts","name":"T-shirts","group":"vetements","image":"/images/products/tshirt-oversize-blanc.jpg","visible":true}'::jsonb),
  ('chemises', 'Chemises', 'vetements', true, '{"slug":"chemises","name":"Chemises","group":"vetements","image":"/images/products/chemise-lin-bleu.jpg","visible":true}'::jsonb),
  ('pantalons', 'Pantalons', 'vetements', true, '{"slug":"pantalons","name":"Pantalons","group":"vetements","image":"/images/products/pantalon-large-beige.jpg","visible":true}'::jsonb),
  ('jupes', 'Jupes', 'vetements', true, '{"slug":"jupes","name":"Jupes","group":"vetements","image":"/images/products/jupe-plissee-rose.jpg","visible":true}'::jsonb),
  ('vestes', 'Vestes', 'vetements', true, '{"slug":"vestes","name":"Vestes","group":"vetements","image":"/images/products/veste-jean-homme.jpg","visible":true}'::jsonb),
  ('chaussures', 'Chaussures', 'chaussures', true, '{"slug":"chaussures","name":"Chaussures","group":"chaussures","image":"/images/products/escarpins-fuchsia.jpg","visible":true}'::jsonb),
  ('sacs', 'Sacs', 'accessoires', true, '{"slug":"sacs","name":"Sacs","group":"accessoires","image":"/images/products/sac-cuir-violet.jpg","visible":true}'::jsonb),
  ('bijoux', 'Bijoux', 'accessoires', true, '{"slug":"bijoux","name":"Bijoux","group":"accessoires","image":"/images/products/collier-dore.jpg","visible":true}'::jsonb),
  ('montres', 'Montres', 'accessoires', true, '{"slug":"montres","name":"Montres","group":"accessoires","image":"/images/products/montre-doree.jpg","visible":true}'::jsonb),
  ('accessoires', 'Accessoires', 'accessoires', true, '{"slug":"accessoires","name":"Accessoires","group":"accessoires","image":"/images/products/lunettes-soleil.jpg","visible":true}'::jsonb)
) as v(slug, name, grp, visible, data)
where not exists (select 1 from public.categories);

insert into public.banners (id, position, active, data)
select * from (values
  ('b1', 0, true, '{"id":"b1","title":"Nouvelle collection Éclat","subtitle":"Satin, couleurs vibrantes et silhouettes fluides pour briller en toute occasion.","image":"/images/banners/hero.jpg","ctaLabel":"Découvrir","link":"/boutique?filtre=nouveautes","active":true}'::jsonb),
  ('b2', 1, true, '{"id":"b2","title":"Accessoires jusqu’à −25 %","subtitle":"Sacs, bijoux et lunettes : la touche finale qui change tout.","image":"/images/banners/accessoires.jpg","ctaLabel":"Découvrir","link":"/boutique?categorie=accessoires&promo=1","active":true}'::jsonb),
  ('b3', 2, true, '{"id":"b3","title":"L’élégance au masculin","subtitle":"Lin, denim et bazin riche : une sélection pensée pour lui.","image":"/images/banners/homme.jpg","ctaLabel":"Découvrir","link":"/categorie/homme","active":true}'::jsonb)
) as v(id, position, active, data)
where not exists (select 1 from public.banners);

insert into public.promos (code, active, data)
select * from (values
  ('BIENVENUE10', true, '{"code":"BIENVENUE10","type":"percent","value":10,"minAmount":0,"active":true,"description":"−10 % sur votre commande"}'::jsonb),
  ('VESTA5000', true, '{"code":"VESTA5000","type":"fixed","value":5000,"minAmount":30000,"active":true,"description":"−5 000 FCFA dès 30 000 FCFA"}'::jsonb)
) as v(code, active, data)
where not exists (select 1 from public.promos);

insert into public.reviews (id, product_id, approved, created_at, data)
select * from (values
  ('r1', 'p01', true, '2026-12-23T09:00:00.000Z', '{"id":"r1","productId":"p01","author":"Fatoumata K.","rating":5,"comment":"Magnifique robe, le satin est de très belle qualité. Livrée en 48 h à Bamako !","approved":true,"createdAt":"2026-12-23T09:00:00.000Z"}'::jsonb),
  ('r2', 'p01', true, '2026-12-24T12:00:00.000Z', '{"id":"r2","productId":"p01","author":"Mariam D.","rating":4,"comment":"Très jolie couleur, taille un peu petit, prenez une taille au-dessus.","approved":true,"createdAt":"2026-12-24T12:00:00.000Z"}'::jsonb),
  ('r3', 'p11', true, '2026-12-20T15:00:00.000Z', '{"id":"r3","productId":"p11","author":"Awa S.","rating":5,"comment":"Le sac est encore plus beau en vrai. Je recommande VESTA.","approved":true,"createdAt":"2026-12-20T15:00:00.000Z"}'::jsonb),
  ('r4', 'p18', true, '2026-12-26T18:00:00.000Z', '{"id":"r4","productId":"p18","author":"Moussa T.","rating":5,"comment":"Bazin de grande qualité, broderie impeccable.","approved":true,"createdAt":"2026-12-26T18:00:00.000Z"}'::jsonb),
  ('r5', 'p10', false, '2026-12-27T08:00:00.000Z', '{"id":"r5","productId":"p10","author":"Ibrahim C.","rating":3,"comment":"Bonnes baskets, mais j’aurais aimé une autre couleur.","approved":false,"createdAt":"2026-12-27T08:00:00.000Z"}'::jsonb)
) as v(id, product_id, approved, created_at, data)
where not exists (select 1 from public.reviews);

insert into public.settings (id, data) values ('main', '{"shopName":"VESTA","logo":"/images/vesta-logo-sm.jpg","phone":"+223 73 46 36 08","whatsapp":"22373463608","email":"rokiatoutoure146@gmail.com","address":"ACI 2000, Bamako, Mali","description":"VESTA est votre boutique de mode à Bamako : vêtements, chaussures, sacs, bijoux et accessoires pour femmes, hommes et enfants. Mode, style et élégance.","currency":"FCFA","delivery":{"standard":{"enabled":true,"price":1500,"delay":"24 à 72 h"},"express":{"enabled":true,"price":3000,"delay":"Le jour même"},"retrait":{"enabled":true,"price":0,"delay":"Dès confirmation"}},"zones":["Bamako — Commune I à VI","Kati","Kalaban Coro","Sénou"],"hours":"Lundi – Samedi : 9 h – 20 h · Dimanche : 14 h – 19 h","cgv":"Les présentes conditions générales de vente régissent les commandes passées sur l’application VESTA. Les prix sont indiqués en FCFA, toutes taxes comprises. La commande est enregistrée dès sa confirmation et le règlement s’effectue à la livraison ou au retrait en boutique. VESTA se réserve le droit d’annuler toute commande en cas de rupture de stock, après en avoir informé le client.","privacy":"Les informations saisies (nom, téléphone, e-mail, adresse) servent uniquement au traitement et à la livraison de vos commandes. Dans cette version, elles sont enregistrées localement sur votre appareil et ne sont pas transmises à un serveur. Vous pouvez les supprimer à tout moment depuis votre espace client ou en effaçant les données de votre navigateur.","returns":"Vous disposez de 7 jours après réception pour échanger un article non porté, non lavé et dans son emballage d’origine. Les bijoux et sous-vêtements ne sont ni repris ni échangés pour des raisons d’hygiène. Contactez-nous par WhatsApp pour organiser l’échange.","deliveryInfo":"Nous livrons à Bamako et dans ses environs. Livraison standard en 24 à 72 h, livraison express le jour même pour les commandes passées avant 14 h. Le retrait en boutique est gratuit. Le règlement s’effectue à la réception de la commande.","socials":{"facebook":"https://facebook.com","instagram":"https://instagram.com","tiktok":"https://tiktok.com"},"adminEmail":"admin@vesta.ml","adminPasswordHash":"f452b26567b0a3d82bd29b6a97cd6ebef7c1cd35864c5565e0caee9fad2f8a68"}'::jsonb)
on conflict (id) do nothing;

insert into public.orders (id, created_at, status, user_id, customer_name, total, data)
select * from (values
  ('VST-261218-K7QD', '2026-12-18T11:20:00.000Z', 'livree', 'u1', 'Aminata Traoré', 43500, '{"id":"VST-261218-K7QD","createdAt":"2026-12-18T11:20:00.000Z","userId":"u1","customer":{"fullName":"Aminata Traoré","phone":"+223 76 12 34 56","email":"aminata@exemple.ml","city":"Bamako","quarter":"Hamdallaye ACI","address":"Rue 412, porte 25","notes":""},"items":[{"productId":"p01","name":"Robe satin Éclat","ref":"VST-RB-001","image":"/images/products/robe-satin-fuchsia.jpg","color":"Fuchsia","size":"M","sizeType":"vetement","qty":1,"unitPrice":28000},{"productId":"p12","name":"Collier doré pendentif rose","ref":"VST-BJ-012","image":"/images/products/collier-dore.jpg","color":"Doré","size":"TU","sizeType":"unique","qty":1,"unitPrice":14000}],"subtotal":42000,"deliveryMethod":"standard","deliveryFee":1500,"discount":0,"promoCode":null,"total":43500,"status":"livree","history":[{"status":"en_attente","date":"2026-12-18T11:20:00.000Z"},{"status":"confirmee","date":"2026-12-18T17:20:00.000Z"},{"status":"en_preparation","date":"2026-12-18T23:20:00.000Z"},{"status":"expediee","date":"2026-12-19T05:20:00.000Z"},{"status":"livree","date":"2026-12-19T11:20:00.000Z"}]}'::jsonb),
  ('VST-261222-M3TA', '2026-12-22T16:05:00.000Z', 'expediee', 'u2', 'Seydou Keïta', 97000, '{"id":"VST-261222-M3TA","createdAt":"2026-12-22T16:05:00.000Z","userId":"u2","customer":{"fullName":"Seydou Keïta","phone":"+223 66 45 78 90","email":"seydou@exemple.ml","city":"Bamako","quarter":"Badalabougou","address":"Près du marché","notes":"Appeler avant de passer"},"items":[{"productId":"p18","name":"Grand boubou bazin riche","ref":"VST-EN-018","image":"/images/products/boubou-bazin.jpg","color":"Violet","size":"L","sizeType":"vetement","qty":1,"unitPrice":65000},{"productId":"p10","name":"Baskets cuir blanc","ref":"VST-CS-010","image":"/images/products/baskets-cuir-blanc.jpg","color":"Blanc","size":"42","sizeType":"pointure","qty":1,"unitPrice":29000}],"subtotal":94000,"deliveryMethod":"express","deliveryFee":3000,"discount":0,"promoCode":null,"total":97000,"status":"expediee","history":[{"status":"en_attente","date":"2026-12-22T16:05:00.000Z"},{"status":"confirmee","date":"2026-12-22T22:05:00.000Z"},{"status":"en_preparation","date":"2026-12-23T04:05:00.000Z"},{"status":"expediee","date":"2026-12-23T10:05:00.000Z"}]}'::jsonb),
  ('VST-261226-B8XN', '2026-12-26T09:40:00.000Z', 'en_preparation', 'u1', 'Aminata Traoré', 36000, '{"id":"VST-261226-B8XN","createdAt":"2026-12-26T09:40:00.000Z","userId":"u1","customer":{"fullName":"Aminata Traoré","phone":"+223 76 12 34 56","email":"aminata@exemple.ml","city":"Bamako","quarter":"Hamdallaye ACI","address":"Rue 412, porte 25","notes":""},"items":[{"productId":"p11","name":"Sac cuir Iris","ref":"VST-SA-011","image":"/images/products/sac-cuir-violet.jpg","color":"Violet","size":"TU","sizeType":"unique","qty":1,"unitPrice":36000}],"subtotal":36000,"deliveryMethod":"retrait","deliveryFee":0,"discount":0,"promoCode":null,"total":36000,"status":"en_preparation","history":[{"status":"en_attente","date":"2026-12-26T09:40:00.000Z"},{"status":"confirmee","date":"2026-12-26T15:40:00.000Z"},{"status":"en_preparation","date":"2026-12-26T21:40:00.000Z"}]}'::jsonb),
  ('VST-261228-R2WF', '2026-12-28T19:15:00.000Z', 'en_attente', 'u2', 'Seydou Keïta', 40500, '{"id":"VST-261228-R2WF","createdAt":"2026-12-28T19:15:00.000Z","userId":"u2","customer":{"fullName":"Seydou Keïta","phone":"+223 66 45 78 90","email":"seydou@exemple.ml","city":"Bamako","quarter":"Badalabougou","address":"Près du marché","notes":"Appeler avant de passer"},"items":[{"productId":"p05","name":"Chemise en lin Ciel","ref":"VST-CH-005","image":"/images/products/chemise-lin-bleu.jpg","color":"Bleu ciel","size":"L","sizeType":"vetement","qty":2,"unitPrice":15000},{"productId":"p14","name":"Lunettes de soleil Œil-de-chat","ref":"VST-AC-014","image":"/images/products/lunettes-soleil.jpg","color":"Noir","size":"TU","sizeType":"unique","qty":1,"unitPrice":9000}],"subtotal":39000,"deliveryMethod":"standard","deliveryFee":1500,"discount":0,"promoCode":null,"total":40500,"status":"en_attente","history":[{"status":"en_attente","date":"2026-12-28T19:15:00.000Z"}]}'::jsonb)
) as v(id, created_at, status, user_id, customer_name, total, data)
where not exists (select 1 from public.orders);

insert into public.profiles (id, full_name, email, phone, data)
select * from (values
  ('u1', 'Aminata Traoré', 'aminata@exemple.ml', '+223 76 12 34 56', '{"id":"u1","fullName":"Aminata Traoré","email":"aminata@exemple.ml","phone":"+223 76 12 34 56","city":"Bamako","quarter":"Hamdallaye ACI","address":"Rue 412, porte 25","passwordHash":"e9f785435cb0f8655997dae0677e941471b99efac38e5c1b6f54b15297677a5d","createdAt":"2026-11-15T10:00:00.000Z"}'::jsonb),
  ('u2', 'Seydou Keïta', 'seydou@exemple.ml', '+223 66 45 78 90', '{"id":"u2","fullName":"Seydou Keïta","email":"seydou@exemple.ml","phone":"+223 66 45 78 90","city":"Bamako","quarter":"Badalabougou","address":"Près du marché","passwordHash":"e9f785435cb0f8655997dae0677e941471b99efac38e5c1b6f54b15297677a5d","createdAt":"2026-12-02T10:00:00.000Z"}'::jsonb)
) as v(id, full_name, email, phone, data)
where not exists (select 1 from public.profiles);

commit;
