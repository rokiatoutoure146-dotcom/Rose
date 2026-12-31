-- ============================================================
-- VESTA — SCRIPT 02 : FONCTIONS SQL SÉCURISÉES
-- À exécuter UNE SEULE FOIS après le script 01
-- ============================================================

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
-- ============================================================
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

-- ============================================================
-- update_order_status : change le statut d'une commande,
-- ajoute l'entrée d'historique, et ajuste les stocks
-- (restock si annulation, re-décrément si annulation retirée).
-- Réservé à l'admin.
-- ============================================================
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
