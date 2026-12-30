-- ============================================================
-- VESTA — SCRIPT 05 : VÉRIFICATION (requêtes en lecture seule)
-- À exécuter APRÈS les scripts 01 à 04 et seed.sql
-- Chaque requête doit renvoyer le résultat indiqué entre ()
-- ============================================================

-- 1) Tables créées (8 tables + 1 vue)
select table_name from information_schema.tables
where table_schema = 'public'
  and table_name in ('products','product_variants','categories','banners',
                     'promos','reviews','settings','orders','profiles',
                     'settings_public')
order by table_name;
-- Attendu : 10 lignes

-- 2) Données importées
select 'products' t, count(*) from public.products
union all select 'variants', count(*) from public.product_variants
union all select 'categories', count(*) from public.categories
union all select 'banners', count(*) from public.banners
union all select 'promos', count(*) from public.promos
union all select 'reviews', count(*) from public.reviews
union all select 'settings', count(*) from public.settings
union all select 'orders', count(*) from public.orders
union all select 'profiles', count(*) from public.profiles;
-- Attendu : products 19+, variants ~100+, categories 15+, banners 3+, promos 2+, reviews 5+, settings 1, orders 4+, profiles 2+

-- 3) Politiques RLS actives
select tablename, policyname from pg_policies
where schemaname = 'public' order by tablename, policyname;
-- Attendu : au moins 25 lignes

-- 4) Fonctions présentes
select proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and proname in ('is_admin','place_order','update_order_status');
-- Attendu : 3 lignes

-- 5) Bucket storage
select id, public from storage.buckets where id = 'images';
-- Attendu : 1 ligne, public = true

-- 6) Realtime activé
select tablename from pg_publication_tables
where pubname = 'supabase_realtime' and schemaname = 'public';
-- Attendu : 8 lignes

-- 7) Test fonction place_order (CRÉE une vraie commande de test !)
-- Décommentez seulement pour tester, puis supprimez la commande test.
-- select public.place_order(jsonb_build_object(
--   'id','TEST-ORDER-001','createdAt',now()::text,'userId',null,
--   'customer', jsonb_build_object('fullName','Test SQL','phone','000','email','','city','','quarter','','address','','notes',''),
--   'items', jsonb_build_array(jsonb_build_object('productId','p01','name','Test','ref','X','image','','color','Fuchsia','size','M','sizeType','vetement','qty',1,'unitPrice',28000)),
--   'subtotal',28000,'deliveryMethod','retrait','deliveryFee',0,'discount',0,'promoCode',null,'total',28000,
--   'status','en_attente','history', jsonb_build_array(jsonb_build_object('status','en_attente','date',now()::text))
-- ));
-- Puis vérifie le stock : select * from product_variants where product_id='p01' and color='Fuchsia' and size='M';
-- Attendu : stock diminué de 1. Pensez à supprimer la commande test ensuite.
