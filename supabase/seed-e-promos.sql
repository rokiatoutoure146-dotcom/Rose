insert into public.promos (code, active, data)
select * from (values
  ('BIENVENUE10', true, '{"code":"BIENVENUE10","type":"percent","value":10,"minAmount":0,"active":true,"description":"−10 % sur votre commande"}'::jsonb),
  ('VESTA5000', true, '{"code":"VESTA5000","type":"fixed","value":5000,"minAmount":30000,"active":true,"description":"−5 000 FCFA dès 30 000 FCFA"}'::jsonb)
) as v(code, active, data)
where not exists (select 1 from public.promos);

-- Avis clients
