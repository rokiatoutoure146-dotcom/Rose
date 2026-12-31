insert into public.banners (id, position, active, data)
select * from (values
  ('b1', 0, true, '{"id":"b1","title":"Nouvelle collection Éclat","subtitle":"Satin, couleurs vibrantes et silhouettes fluides pour briller en toute occasion.","image":"/images/banners/hero.jpg","ctaLabel":"Découvrir","link":"/boutique?filtre=nouveautes","active":true}'::jsonb),
  ('b2', 1, true, '{"id":"b2","title":"Accessoires jusqu’à −25 %","subtitle":"Sacs, bijoux et lunettes : la touche finale qui change tout.","image":"/images/banners/accessoires.jpg","ctaLabel":"Découvrir","link":"/boutique?categorie=accessoires&promo=1","active":true}'::jsonb),
  ('b3', 2, true, '{"id":"b3","title":"L’élégance au masculin","subtitle":"Lin, denim et bazin riche : une sélection pensée pour lui.","image":"/images/banners/homme.jpg","ctaLabel":"Découvrir","link":"/categorie/homme","active":true}'::jsonb)
) as v(id, position, active, data)
where not exists (select 1 from public.banners);

-- Codes promo
