-- Sahel — business logic (SECURITY DEFINER). Every function re-checks authorization itself.

-- =====================================================================
-- Store lifecycle
-- =====================================================================
create or replace function request_store(p_name text, p_slug text, p_phone text default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); sid uuid; reserved text[] := array['admin','api','store','stores','login','register','dashboard','merchant','app','www','sahel','assets'];
begin
  if uid is null then raise exception 'not_authenticated' using errcode = '28000'; end if;
  if exists (select 1 from profiles where id = uid and is_suspended) then raise exception 'account_suspended' using errcode = '42501'; end if;
  p_slug := lower(trim(p_slug));
  if p_slug = any (reserved) then raise exception 'slug_reserved'; end if;
  if p_slug !~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$' then raise exception 'slug_invalid'; end if;
  if exists (select 1 from stores where slug = p_slug) then raise exception 'slug_taken'; end if;
  if (select count(*) from stores where owner_id = uid) >= 10 then raise exception 'too_many_stores'; end if;
  insert into merchants(user_id) values (uid) on conflict do nothing;
  insert into stores(owner_id, slug, name, contact_phone, status) values (uid, p_slug, trim(p_name), p_phone, 'active') returning id into sid;   -- free plan: online immediately, 3 products
  insert into store_settings(store_id) values (sid);
  insert into delivery_settings(store_id) values (sid);
  -- delivery prices are never invented: every wilaya starts unavailable with no price, the merchant configures them
  insert into delivery_wilayas(store_id, wilaya_code) select sid, code from wilayas;
  insert into store_payment_methods(store_id, method) select sid, m from unnest(array['cod','ccp','baridimob','rip','other']) m;
  perform notify_admins('store_created', 'store_created', trim(p_name), jsonb_build_object('store_id', sid));
  return sid;
end $$;

create or replace function admin_review_payment(p_payment uuid, p_approve boolean, p_reason text default null, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); pay subscription_payments; base timestamptz; st stores; days int := platform_int('subscription_days', 30);
begin
  if not is_super_admin(uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into pay from subscription_payments where id = p_payment for update;
  if not found then raise exception 'payment_not_found'; end if;
  if pay.status <> 'pending' then raise exception 'payment_already_reviewed'; end if;
  select * into st from stores where id = pay.store_id;
  if p_approve then
    select greatest(now(), coalesce(max(expires_at), now())) into base from subscriptions where store_id = pay.store_id;
    update subscription_payments set status = 'approved', admin_note = p_note, reviewed_at = now(), reviewed_by = uid where id = p_payment;
    insert into subscriptions(store_id, status, starts_at, expires_at, payment_id, created_by)
      values (pay.store_id, 'active', base, base + make_interval(days => days), p_payment, uid);
    perform notify(st.owner_id, st.id, 'payment_approved', 'payment_approved');
  else
    if p_reason is null or length(trim(p_reason)) < 3 then raise exception 'rejection_reason_required'; end if;
    update subscription_payments set status = 'rejected', rejection_reason = p_reason, admin_note = p_note, reviewed_at = now(), reviewed_by = uid where id = p_payment;
    perform notify(st.owner_id, st.id, 'payment_rejected', 'payment_rejected', p_reason);
  end if;
  insert into audit_logs(store_id, actor_id, action, entity, entity_id, details)
    values (pay.store_id, uid, case when p_approve then 'payment.approve' else 'payment.reject' end, 'subscription_payments', p_payment::text,
            jsonb_build_object('reference', pay.reference, 'amount', pay.amount_dzd, 'reason', p_reason, 'note', p_note));
end $$;

create or replace function admin_set_store_status(p_store uuid, p_status store_status, p_reason text default null) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); st stores;
begin
  if not is_super_admin(uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into st from stores where id = p_store for update;
  if not found then raise exception 'store_not_found'; end if;
  if p_status = 'pending' then raise exception 'invalid_status'; end if;
  update stores set status = p_status where id = p_store;
  perform notify(st.owner_id, st.id, 'store_' || p_status::text, 'store_' || p_status::text, p_reason);
  insert into audit_logs(store_id, actor_id, action, entity, entity_id, details)
    values (p_store, uid, 'store.' || p_status::text, 'stores', p_store::text, jsonb_build_object('reason', p_reason, 'previous', st.status));
end $$;

create or replace function admin_extend_subscription(p_store uuid, p_days int, p_note text) returns void
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); base timestamptz;
begin
  if not is_super_admin(uid) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_days not between 1 and 730 or p_note is null or length(trim(p_note)) < 3 then raise exception 'invalid_arguments'; end if;
  select greatest(now(), coalesce(max(expires_at), now())) into base from subscriptions where store_id = p_store;
  insert into subscriptions(store_id, status, starts_at, expires_at, note, created_by) values (p_store, 'active', base, base + make_interval(days => p_days), p_note, uid);
  update stores set status = 'active' where id = p_store and status in ('pending','rejected');
  insert into audit_logs(store_id, actor_id, action, entity, entity_id, details) values (p_store, uid, 'subscription.extend', 'subscriptions', p_store::text, jsonb_build_object('days', p_days, 'note', p_note));
  perform notify((select owner_id from stores where id = p_store), p_store, 'subscription_extended', 'subscription_extended');
end $$;

create or replace function admin_set_subscription_suspended(p_store uuid, p_suspended boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin(auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  update subscriptions set status = case when p_suspended then 'suspended' else 'active' end where store_id = p_store;
  insert into audit_logs(store_id, actor_id, action, entity, entity_id) values (p_store, auth.uid(), case when p_suspended then 'subscription.suspend' else 'subscription.resume' end, 'subscriptions', p_store::text);
end $$;

create or replace function admin_set_merchant_suspended(p_user uuid, p_suspended boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin(auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'cannot_suspend_self'; end if;
  update merchants set is_suspended = p_suspended where user_id = p_user;
  insert into audit_logs(actor_id, action, entity, entity_id, details) values (auth.uid(), case when p_suspended then 'merchant.suspend' else 'merchant.reactivate' end, 'merchants', p_user::text, '{}');
end $$;

create or replace function admin_overview() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_super_admin(auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'merchants', (select count(*) from merchants), 'stores', (select count(*) from stores),
    'active_stores', (select count(*) from stores s where store_is_operational(s.id)),
    'paid_stores', (select count(distinct store_id) from subscriptions where status = 'active' and starts_at <= now() and expires_at > now()),
    'active_subscriptions', (select count(distinct store_id) from subscriptions where status = 'active' and starts_at <= now() and expires_at > now()),
    'expired_subscriptions', (select count(*) from stores s where subscription_state(s.id) = 'expired'),
    'pending_payments', (select count(*) from subscription_payments where status = 'pending'),
    'revenue_dzd', coalesce((select sum(amount_dzd) from subscription_payments where status = 'approved'), 0),
    'new_registrations_30d', (select count(*) from profiles where created_at > now() - interval '30 days'));
end $$;

-- =====================================================================
-- Staff
-- =====================================================================
create or replace function add_staff(p_store uuid, p_email text, p_role text) returns uuid
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); target uuid; perms text[]; sid uuid;
begin
  if not (is_store_owner(p_store, uid) and store_is_operational(p_store)) then raise exception 'forbidden' using errcode = '42501'; end if;
  select id into target from auth.users where lower(email) = lower(trim(p_email));
  if target is null then raise exception 'user_not_found'; end if;     -- the person must register first
  if target = uid then raise exception 'cannot_add_self'; end if;
  select permissions into perms from staff_roles where code = p_role;
  if perms is null then raise exception 'role_not_found'; end if;
  insert into staff_members(store_id, user_id, role, permissions, invited_by) values (p_store, target, p_role, perms, uid)
    on conflict (store_id, user_id) do update set role = excluded.role, permissions = excluded.permissions, is_active = true returning id into sid;
  perform notify(target, p_store, 'staff_added', 'staff_added');
  return sid;
end $$;

-- =====================================================================
-- Inventory
-- =====================================================================
create or replace function adjust_stock(p_product uuid, p_variant uuid, p_delta int, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare pr products; v product_variants; newq int;
begin
  select * into pr from products where id = p_product for update;
  if not found then raise exception 'product_not_found'; end if;
  if not can_write(pr.store_id, 'inventory.manage', auth.uid()) and not can_write(pr.store_id, 'products.manage', auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_variant is not null then
    select * into v from product_variants where id = p_variant and product_id = p_product for update;
    if not found then raise exception 'variant_not_found'; end if;
    newq := v.stock + p_delta; if newq < 0 then raise exception 'negative_stock'; end if;
    update product_variants set stock = newq where id = p_variant;
  else
    newq := pr.stock + p_delta; if newq < 0 then raise exception 'negative_stock'; end if;
    update products set stock = newq where id = p_product;
  end if;
  insert into inventory_movements(store_id, product_id, variant_id, delta, reason, created_by) values (pr.store_id, p_product, p_variant, p_delta, coalesce(nullif(trim(p_reason), ''), 'manual'), auth.uid());
end $$;

-- =====================================================================
-- Checkout: guest orders, all prices computed server-side
-- =====================================================================
create or replace function process_order(p_store uuid, p_items jsonb, p_wilaya int, p_delivery delivery_type, p_coupon text,
                                         p_customer jsonb, p_payment text, p_dry boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  st stores; sset store_settings; it jsonb; pr products; v product_variants; qty int; unit int; subtotal int := 0; has_variants boolean;
  dw delivery_wilayas; dset delivery_settings; delivery int := 0; cp coupons; disc int := 0; eligible int := 0; free_ship boolean := false;
  lines jsonb := '[]'::jsonb; oid uuid; onum int; ref text; cust uuid; total int; i int := 0;
  cname text; cphone text; caddr text; ccommune text; lowq int;
begin
  if not store_is_operational(p_store) then raise exception 'store_unavailable'; end if;
  select * into st from stores where id = p_store; select * into sset from store_settings where store_id = p_store; select * into dset from delivery_settings where store_id = p_store;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then raise exception 'invalid_items'; end if;

  if not p_dry then
    cname := trim(p_customer->>'name'); cphone := regexp_replace(coalesce(p_customer->>'phone',''), '\s', '', 'g'); caddr := trim(p_customer->>'address'); ccommune := trim(p_customer->>'commune');
    if length(cname) < 2 then raise exception 'invalid_name'; end if;
    if cphone !~ '^(\+213|0)[5-7][0-9]{8}$' then raise exception 'invalid_phone'; end if;
    if length(caddr) < 5 or length(coalesce(ccommune,'')) < 2 then raise exception 'invalid_address'; end if;
    if not exists (select 1 from store_payment_methods where store_id = p_store and method = p_payment and is_active) then raise exception 'payment_method_unavailable'; end if;
  end if;

  for it in select * from jsonb_array_elements(p_items) loop
    qty := (it->>'quantity')::int; if qty is null or qty not between 1 and 50 then raise exception 'invalid_quantity'; end if;
    select * into pr from products where id = (it->>'product_id')::uuid and store_id = p_store and is_published and product_in_plan(p_store, id) for update;
    if not found then raise exception 'product_unavailable'; end if;
    select exists (select 1 from product_variants where product_id = pr.id) into has_variants;
    v := null;
    if has_variants then
      if (it->>'variant_id') is null then raise exception 'variant_required'; end if;
      select * into v from product_variants where id = (it->>'variant_id')::uuid and product_id = pr.id for update;
      if not found or not v.is_available then raise exception 'variant_unavailable'; end if;
      if v.stock < qty then raise exception 'out_of_stock'; end if;
      unit := coalesce(v.price_dzd, pr.sale_price_dzd, pr.price_dzd);
      if not p_dry then update product_variants set stock = stock - qty where id = v.id; end if;
    else
      if pr.track_stock and pr.stock < qty then raise exception 'out_of_stock'; end if;
      unit := coalesce(pr.sale_price_dzd, pr.price_dzd);
      if not p_dry and pr.track_stock then update products set stock = stock - qty where id = pr.id; end if;
    end if;
    subtotal := subtotal + unit * qty;
    lines := lines || jsonb_build_object('product_id', pr.id, 'variant_id', v.id, 'category_id', pr.category_id, 'title', pr.title, 'attributes', coalesce(v.attributes, '{}'::jsonb),
                                         'sku', coalesce(v.sku, pr.sku), 'quantity', qty, 'unit', unit);
    if not p_dry then
      lowq := (select case when v.id is not null then v.stock - qty else pr.stock - qty end);
      if pr.track_stock and lowq <= pr.low_stock_threshold then perform notify(st.owner_id, st.id, 'low_stock', 'low_stock', pr.title, jsonb_build_object('product_id', pr.id)); end if;
    end if;
  end loop;

  -- delivery price comes only from this merchant's configuration
  select * into dw from delivery_wilayas where store_id = p_store and wilaya_code = p_wilaya;
  if not found or not dw.is_available then raise exception 'delivery_unavailable'; end if;
  if p_delivery = 'home' then
    if not dset.home_enabled or dw.home_price is null then raise exception 'delivery_type_unavailable'; end if; delivery := dw.home_price;
  else
    if not dset.office_enabled or dw.office_price is null then raise exception 'delivery_type_unavailable'; end if; delivery := dw.office_price;
  end if;
  if sset.free_delivery_threshold is not null and subtotal >= sset.free_delivery_threshold then delivery := 0; end if;

  if p_coupon is not null and length(trim(p_coupon)) > 0 then
    select * into cp from coupons where store_id = p_store and code = upper(trim(p_coupon)) and is_active for update;
    if not found then raise exception 'coupon_invalid'; end if;
    if (cp.starts_at is not null and cp.starts_at > now()) or (cp.expires_at is not null and cp.expires_at <= now()) then raise exception 'coupon_expired'; end if;
    if cp.usage_limit is not null and cp.used_count >= cp.usage_limit then raise exception 'coupon_exhausted'; end if;
    if subtotal < cp.min_order_dzd then raise exception 'coupon_min_order'; end if;
    select coalesce(sum((l->>'unit')::int * (l->>'quantity')::int), 0) into eligible from jsonb_array_elements(lines) l
      where (cardinality(cp.product_ids) = 0 and cardinality(cp.category_ids) = 0)
         or (l->>'product_id')::uuid = any (cp.product_ids) or ((l->>'category_id') is not null and (l->>'category_id')::uuid = any (cp.category_ids));
    if eligible = 0 then raise exception 'coupon_not_applicable'; end if;
    if cp.type = 'percent' then disc := (eligible * cp.value) / 100;
    elsif cp.type = 'fixed' then disc := least(cp.value, eligible);
    else free_ship := true; end if;
    if free_ship then disc := 0; delivery := 0; end if;
  end if;
  total := greatest(subtotal - disc, 0) + delivery;

  if p_dry then
    return jsonb_build_object('subtotal_dzd', subtotal, 'delivery_price_dzd', delivery, 'discount_dzd', disc, 'total_dzd', total, 'coupon_applied', cp.id is not null);
  end if;

  update stores set next_order_number = next_order_number + 1 where id = p_store returning next_order_number - 1 into onum;
  insert into customers(store_id, full_name, phone, wilaya_code, orders_count, total_spent_dzd) values (p_store, cname, cphone, p_wilaya, 1, total)
    on conflict (store_id, phone) do update set full_name = excluded.full_name, wilaya_code = excluded.wilaya_code, orders_count = customers.orders_count + 1, total_spent_dzd = customers.total_spent_dzd + total
    returning id into cust;
  insert into orders(store_id, customer_id, order_number, customer_name, customer_phone, wilaya_code, commune, address, delivery_type, subtotal_dzd, delivery_price_dzd, discount_dzd, total_dzd, coupon_id, payment_method)
    values (p_store, cust, onum, cname, cphone, p_wilaya, ccommune, caddr, p_delivery, subtotal, delivery, disc, total, cp.id, p_payment) returning id, reference into oid, ref;
  insert into order_items(order_id, store_id, product_id, variant_id, title, attributes, sku, quantity, unit_price_dzd)
    select oid, p_store, (l->>'product_id')::uuid, nullif(l->>'variant_id','')::uuid, l->>'title', l->'attributes', l->>'sku', (l->>'quantity')::int, (l->>'unit')::int from jsonb_array_elements(lines) l;
  insert into inventory_movements(store_id, product_id, variant_id, delta, reason, order_id)
    select p_store, (l->>'product_id')::uuid, nullif(l->>'variant_id','')::uuid, -(l->>'quantity')::int, 'order', oid from jsonb_array_elements(lines) l;
  if cp.id is not null then
    update coupons set used_count = used_count + 1 where id = cp.id;
    insert into coupon_usages(coupon_id, order_id, store_id, discount_dzd) values (cp.id, oid, p_store, disc);
  end if;
  perform notify(st.owner_id, p_store, 'new_order', 'new_order', '#' || onum, jsonb_build_object('order_id', oid));
  return jsonb_build_object('order_id', oid, 'order_number', onum, 'reference', ref, 'subtotal_dzd', subtotal, 'delivery_price_dzd', delivery, 'discount_dzd', disc, 'total_dzd', total);
end $$;
revoke all on function process_order(uuid,jsonb,int,delivery_type,text,jsonb,text,boolean) from public, anon, authenticated;

create or replace function quote_order(p_store uuid, p_items jsonb, p_wilaya int, p_delivery delivery_type, p_coupon text default null) returns jsonb
language sql security definer set search_path = public as $$ select process_order(p_store, p_items, p_wilaya, p_delivery, p_coupon, null, null, true) $$;
create or replace function place_order(p_store uuid, p_items jsonb, p_customer jsonb, p_delivery delivery_type, p_payment text, p_coupon text default null) returns jsonb
language sql security definer set search_path = public as $$ select process_order(p_store, p_items, nullif(p_customer->>'wilaya','')::int, p_delivery, p_coupon, p_customer, p_payment, false) $$;
grant execute on function quote_order(uuid,jsonb,int,delivery_type,text), place_order(uuid,jsonb,jsonb,delivery_type,text,text) to anon, authenticated;

-- customer-side order tracking (reference + phone, no account)
create or replace function track_order(p_reference text, p_phone text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare o orders;
begin
  select * into o from orders where reference = upper(trim(p_reference)) and customer_phone = regexp_replace(coalesce(p_phone,''), '\s', '', 'g');
  if not found then return null; end if;
  return jsonb_build_object('order_number', o.order_number, 'status', o.status, 'total_dzd', o.total_dzd, 'created_at', o.created_at,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('id', i.id, 'title', i.title, 'quantity', i.quantity, 'product_id', i.product_id,
              'reviewed', exists (select 1 from product_reviews r where r.order_item_id = i.id))), '[]'::jsonb) from order_items i where i.order_id = o.id));
end $$;
grant execute on function track_order(text,text) to anon, authenticated;

-- verified-purchase reviews: only for delivered orders, once per purchased item
create or replace function submit_review(p_reference text, p_phone text, p_order_item uuid, p_rating int, p_comment text, p_photo text default null) returns void
language plpgsql security definer set search_path = public as $$
declare o orders; it order_items;
begin
  select * into o from orders where reference = upper(trim(p_reference)) and customer_phone = regexp_replace(coalesce(p_phone,''), '\s', '', 'g');
  if not found then raise exception 'order_not_found'; end if;
  if o.status <> 'delivered' then raise exception 'order_not_delivered'; end if;
  select * into it from order_items where id = p_order_item and order_id = o.id and product_id is not null;
  if not found then raise exception 'item_not_found'; end if;
  if exists (select 1 from product_reviews where order_item_id = it.id) then raise exception 'already_reviewed'; end if;
  if p_rating not between 1 and 5 then raise exception 'invalid_rating'; end if;
  insert into product_reviews(store_id, product_id, order_item_id, customer_name, rating, comment, photo_path)
    values (o.store_id, it.product_id, it.id, o.customer_name, p_rating, nullif(trim(p_comment), ''), p_photo);
  perform notify((select owner_id from stores where id = o.store_id), o.store_id, 'new_review', 'new_review', it.title);
end $$;
grant execute on function submit_review(text,text,uuid,int,text,text) to anon, authenticated;

create or replace function report_review(p_review uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare r product_reviews;
begin
  select * into r from product_reviews where id = p_review and status = 'approved';
  if not found then raise exception 'review_not_found'; end if;
  if p_reason is null or length(trim(p_reason)) < 3 then raise exception 'reason_required'; end if;
  update product_reviews set reported = true, report_reason = left(trim(p_reason), 300) where id = p_review;
  perform notify_admins('review_reported', 'review_reported', left(trim(p_reason), 120), jsonb_build_object('review_id', p_review, 'store_id', r.store_id));
  perform notify((select owner_id from stores where id = r.store_id), r.store_id, 'review_reported', 'review_reported');
end $$;
grant execute on function report_review(uuid,text) to anon, authenticated;

-- =====================================================================
-- Domain / store resolution
-- =====================================================================
create or replace function resolve_store(p_host text default null, p_slug text default null) returns text
language sql stable security definer set search_path = public as $$
  select s.slug from stores s
  where store_is_operational(s.id)
    and ((p_slug is not null and s.slug = lower(p_slug))
      or (p_slug is null and exists (select 1 from store_domains d where d.store_id = s.id and d.domain = lower(p_host) and d.verified_at is not null)))
  limit 1
$$;
grant execute on function resolve_store(text,text) to anon, authenticated;

-- =====================================================================
-- Analytics (merchant-scoped; revenue excludes cancelled/returned orders)
-- =====================================================================
create or replace function store_overview(p_store uuid, p_from timestamptz, p_to timestamptz) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not has_perm(p_store, 'analytics.view', auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return jsonb_build_object(
    'revenue_dzd', coalesce((select sum(total_dzd) from orders where store_id = p_store and created_at between p_from and p_to and status not in ('cancelled','returned')), 0),
    'orders_total', (select count(*) from orders where store_id = p_store and created_at between p_from and p_to),
    'by_status', coalesce((select jsonb_object_agg(status, c) from (select status, count(*) c from orders where store_id = p_store and created_at between p_from and p_to group by status) x), '{}'::jsonb),
    'customers', (select count(*) from customers where store_id = p_store),
    'products', (select count(*) from products where store_id = p_store),
    'low_stock', (select count(*) from products where store_id = p_store and track_stock and stock <= low_stock_threshold));
end $$;

create or replace function sales_series(p_store uuid, p_from timestamptz, p_to timestamptz, p_bucket text default 'day')
returns table(period date, orders bigint, revenue bigint) language plpgsql stable security definer set search_path = public as $$
begin
  if not has_perm(p_store, 'analytics.view', auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_bucket not in ('day','week','month','year') then raise exception 'invalid_bucket'; end if;
  return query select date_trunc(p_bucket, o.created_at)::date, count(*), coalesce(sum(o.total_dzd) filter (where o.status not in ('cancelled','returned')), 0)::bigint
    from orders o where o.store_id = p_store and o.created_at between p_from and p_to group by 1 order by 1;
end $$;

create or replace function top_products(p_store uuid, p_from timestamptz, p_to timestamptz, p_limit int default 10)
returns table(product_id uuid, title text, quantity bigint, revenue bigint) language plpgsql stable security definer set search_path = public as $$
begin
  if not has_perm(p_store, 'analytics.view', auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select i.product_id, max(i.title), sum(i.quantity)::bigint, sum(i.quantity * i.unit_price_dzd)::bigint
    from order_items i join orders o on o.id = i.order_id
    where i.store_id = p_store and o.created_at between p_from and p_to and o.status not in ('cancelled','returned') group by i.product_id order by 3 desc limit least(p_limit, 50);
end $$;

create or replace function revenue_by_wilaya(p_store uuid, p_from timestamptz, p_to timestamptz)
returns table(wilaya_code smallint, orders bigint, revenue bigint) language plpgsql stable security definer set search_path = public as $$
begin
  if not has_perm(p_store, 'analytics.view', auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select o.wilaya_code, count(*), coalesce(sum(o.total_dzd) filter (where o.status not in ('cancelled','returned')), 0)::bigint
    from orders o where o.store_id = p_store and o.created_at between p_from and p_to group by 1 order by 3 desc;
end $$;

create or replace function coupon_performance(p_store uuid, p_from timestamptz, p_to timestamptz)
returns table(code text, uses bigint, discount_total bigint) language plpgsql stable security definer set search_path = public as $$
begin
  if not has_perm(p_store, 'analytics.view', auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return query select c.code, count(u.id), coalesce(sum(u.discount_dzd), 0)::bigint from coupons c left join coupon_usages u on u.coupon_id = c.id and u.created_at between p_from and p_to
    where c.store_id = p_store group by c.code order by 2 desc;
end $$;

-- expiry housekeeping (run daily with pg_cron): reminders 5 days before, one notice at expiry
create or replace function process_expirations() returns int
language plpgsql security definer set search_path = public as $$
declare n int := 0; r record;
begin
  for r in select s.id, s.owner_id, max(x.expires_at) exp from stores s join subscriptions x on x.store_id = s.id where s.status = 'active' group by s.id, s.owner_id loop
    if r.exp between now() and now() + interval '5 days' and not exists (select 1 from notifications where store_id = r.id and type = 'subscription_expiring' and created_at > now() - interval '7 days') then
      perform notify(r.owner_id, r.id, 'subscription_expiring', 'subscription_expiring', null, jsonb_build_object('expires_at', r.exp)); n := n + 1;
    elsif r.exp <= now() and not exists (select 1 from notifications where store_id = r.id and type = 'subscription_expired' and created_at > r.exp) then
      perform notify(r.owner_id, r.id, 'subscription_expired', 'subscription_expired'); n := n + 1;
    end if;
  end loop;
  return n;
end $$;
revoke all on function process_expirations() from public, anon, authenticated;

-- =====================================================================
-- Grants for authenticated RPCs
-- =====================================================================
revoke all on function request_store(text,text,text), admin_review_payment(uuid,boolean,text,text), admin_set_store_status(uuid,store_status,text), admin_extend_subscription(uuid,int,text),
  admin_set_subscription_suspended(uuid,boolean), admin_set_merchant_suspended(uuid,boolean), admin_overview(), add_staff(uuid,text,text), adjust_stock(uuid,uuid,int,text),
  store_overview(uuid,timestamptz,timestamptz), sales_series(uuid,timestamptz,timestamptz,text), top_products(uuid,timestamptz,timestamptz,int), revenue_by_wilaya(uuid,timestamptz,timestamptz),
  coupon_performance(uuid,timestamptz,timestamptz) from public, anon;
grant execute on function request_store(text,text,text), admin_review_payment(uuid,boolean,text,text), admin_set_store_status(uuid,store_status,text), admin_extend_subscription(uuid,int,text),
  admin_set_subscription_suspended(uuid,boolean), admin_set_merchant_suspended(uuid,boolean), admin_overview(), add_staff(uuid,text,text), adjust_stock(uuid,uuid,int,text),
  store_overview(uuid,timestamptz,timestamptz), sales_series(uuid,timestamptz,timestamptz,text), top_products(uuid,timestamptz,timestamptz,int), revenue_by_wilaya(uuid,timestamptz,timestamptz),
  coupon_performance(uuid,timestamptz,timestamptz) to authenticated;
grant execute on function subscription_state(uuid) to authenticated;
