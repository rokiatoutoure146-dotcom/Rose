insert into public.reviews (id, product_id, approved, created_at, data)
select * from (values
  ('r1', 'p01', true, '2026-12-23T09:00:00.000Z', '{"id":"r1","productId":"p01","author":"Fatoumata K.","rating":5,"comment":"Magnifique robe, le satin est de très belle qualité. Livrée en 48 h à Bamako !","approved":true,"createdAt":"2026-12-23T09:00:00.000Z"}'::jsonb),
  ('r2', 'p01', true, '2026-12-24T12:00:00.000Z', '{"id":"r2","productId":"p01","author":"Mariam D.","rating":4,"comment":"Très jolie couleur, taille un peu petit, prenez une taille au-dessus.","approved":true,"createdAt":"2026-12-24T12:00:00.000Z"}'::jsonb),
  ('r3', 'p11', true, '2026-12-20T15:00:00.000Z', '{"id":"r3","productId":"p11","author":"Awa S.","rating":5,"comment":"Le sac est encore plus beau en vrai. Je recommande VESTA.","approved":true,"createdAt":"2026-12-20T15:00:00.000Z"}'::jsonb),
  ('r4', 'p18', true, '2026-12-26T18:00:00.000Z', '{"id":"r4","productId":"p18","author":"Moussa T.","rating":5,"comment":"Bazin de grande qualité, broderie impeccable.","approved":true,"createdAt":"2026-12-26T18:00:00.000Z"}'::jsonb),
  ('r5', 'p10', false, '2026-12-27T08:00:00.000Z', '{"id":"r5","productId":"p10","author":"Ibrahim C.","rating":3,"comment":"Bonnes baskets, mais j’aurais aimé une autre couleur.","approved":false,"createdAt":"2026-12-27T08:00:00.000Z"}'::jsonb)
) as v(id, product_id, approved, created_at, data)
where not exists (select 1 from public.reviews);

-- Paramètres de la boutique
