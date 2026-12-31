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

-- Bannières
