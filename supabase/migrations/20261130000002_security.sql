-- Sahel — authorization layer. Tenant isolation is enforced here, never in the frontend.

-- =====================================================================
-- Helpers
-- =====================================================================
create or replace function is_super_admin(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select uid is not null and uid = auth.uid() and exists (select 1 from super_admins where user_id = uid)
$$;

create or replace function is_store_owner(sid uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select uid is not null and uid = auth.uid() and exists (select 1 from stores s join profiles p on p.id = s.owner_id
                 where s.id = sid and s.owner_id = uid and not p.is_suspended
                   and not coalesce((select m.is_suspended from merchants m where m.user_id = s.owner_id), false))
$$;

-- Store is online: status active and owner/merchant not suspended. The free plan needs no subscription.
create or replace function store_is_operational(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from stores s join profiles p on p.id = s.owner_id
    where s.id = sid and s.status = 'active' and not p.is_suspended
      and not coalesce((select m.is_suspended from merchants m where m.user_id = s.owner_id), false))
$$;

create or replace function platform_int(k text, fallback int) returns int
language sql stable security definer set search_path = public as $$
  select coalesce((select (value #>> '{}')::int from platform_settings where key = k), fallback)
$$;

-- Paid plan: an approved, non-suspended subscription window covering now
create or replace function store_is_paid(sid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from subscriptions sub where sub.store_id = sid and sub.status = 'active' and sub.starts_at <= now() and sub.expires_at > now())
$$;

-- Free plan shows only the first N products (oldest first); the rest stay saved but hidden until the plan is paid.
create or replace function product_in_plan(sid uuid, pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select store_is_paid(sid) or (
    select count(*) from products p, (select created_at, id from products where id = pid) me
    where p.store_id = sid and (p.created_at, p.id) < (me.created_at, me.id)) < platform_int('free_product_limit', 3)
$$;

-- owner, or active staff holding the permission
create or replace function has_perm(sid uuid, perm text, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select uid is not null and uid = auth.uid() and (is_store_owner(sid, uid)
      or exists (select 1 from staff_members sm join profiles p on p.id = sm.user_id
                 where sm.store_id = sid and sm.user_id = uid and sm.is_active and not p.is_suspended
                   and perm = any (sm.permissions)
                   and exists (select 1 from stores s where s.id = sid and s.status <> 'rejected')))
$$;

create or replace function is_member(sid uuid, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select uid is not null and uid = auth.uid() and (is_store_owner(sid, uid)
      or exists (select 1 from staff_members sm where sm.store_id = sid and sm.user_id = uid and sm.is_active))
$$;

-- reads for dashboards stay possible after expiry; writes need an operational store
create or replace function can_write(sid uuid, perm text, uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select has_perm(sid, perm, uid) and store_is_operational(sid)
$$;

create or replace function subscription_state(sid uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when s.status = 'suspended' then 'suspended'
    when s.status = 'rejected' then 'rejected'
    when sub.id is null or sub.starts_at > now() then 'free'
    when sub.status = 'suspended' then 'suspended'
    when sub.expires_at <= now() then 'expired'
    else 'active' end
  from stores s left join lateral (select * from subscriptions x where x.store_id = s.id order by x.expires_at desc limit 1) sub on true
  where s.id = sid and (is_member(s.id, auth.uid()) or is_super_admin(auth.uid()))
$$;

create or replace function notify(target uuid, sid uuid, t text, title text, body text default null, d jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into notifications(user_id, store_id, type, title, body, data) values (target, sid, t, title, body, d)
$$;
revoke all on function notify(uuid,uuid,text,text,text,jsonb) from public, anon, authenticated;

create or replace function notify_admins(t text, title text, body text default null, d jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into notifications(user_id, type, title, body, data) select user_id, t, title, body, d from super_admins
$$;
revoke all on function notify_admins(text,text,text,jsonb) from public, anon, authenticated;

-- =====================================================================
-- Profiles
-- =====================================================================
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles(id, full_name, phone, language)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email,'@',1)),
          nullif(new.raw_user_meta_data->>'phone',''), coalesce(nullif(new.raw_user_meta_data->>'language',''), 'ar'));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- =====================================================================
-- Audit trigger for tenant tables (records the acting user)
-- =====================================================================
create or replace function audit_row() returns trigger
language plpgsql security definer set search_path = public as $$
declare j jsonb := to_jsonb(coalesce(new, old)); sid uuid;
begin
  if auth.uid() is null then return coalesce(new, old); end if;
  sid := coalesce((j->>'store_id')::uuid, case when tg_table_name = 'stores' then (j->>'id')::uuid end);
  insert into audit_logs(store_id, actor_id, action, entity, entity_id, details)
  values (sid, auth.uid(), lower(tg_op), tg_table_name, coalesce(j->>'id', j->>'code'),
          case when tg_op = 'UPDATE' then jsonb_build_object('before', to_jsonb(old) - 'search', 'after', to_jsonb(new) - 'search')
               when tg_op = 'INSERT' then jsonb_build_object('after', to_jsonb(new)) else jsonb_build_object('before', to_jsonb(old)) end);
  return coalesce(new, old);
end $$;
create trigger audit_products after insert or update or delete on products for each row execute function audit_row();
create trigger audit_variants after insert or update or delete on product_variants for each row execute function audit_row();
create trigger audit_orders after update on orders for each row execute function audit_row();
create trigger audit_coupons after insert or update or delete on coupons for each row execute function audit_row();
create trigger audit_staff after insert or update or delete on staff_members for each row execute function audit_row();
create trigger audit_delivery after insert or update or delete on delivery_wilayas for each row execute function audit_row();
create trigger audit_store_settings after update on store_settings for each row execute function audit_row();
create trigger audit_stores after update on stores for each row execute function audit_row();
create trigger audit_domains after insert or delete on store_domains for each row execute function audit_row();

create or replace function products_plan_limit() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not store_is_paid(new.store_id) and (select count(*) from products where store_id = new.store_id) >= platform_int('free_product_limit', 3) then
    raise exception 'free_plan_limit' using errcode = '42501';
  end if;
  return new;
end $$;
create trigger products_plan_limit_trg before insert on products for each row execute function products_plan_limit();

-- cross-tenant integrity: a row may only reference parents of its own store
create or replace function enforce_same_store() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name in ('product_variants','product_images','inventory_movements') then
    if not exists (select 1 from products where id = new.product_id and store_id = new.store_id) then raise exception 'cross_tenant_reference' using errcode = '42501'; end if;
  elsif tg_table_name = 'products' and new.category_id is not null then
    if not exists (select 1 from categories where id = new.category_id and store_id = new.store_id) then raise exception 'cross_tenant_reference' using errcode = '42501'; end if;
  end if;
  return new;
end $$;
create trigger same_store_variants before insert or update on product_variants for each row execute function enforce_same_store();
create trigger same_store_images before insert or update on product_images for each row execute function enforce_same_store();
create trigger same_store_products before insert or update on products for each row execute function enforce_same_store();

-- =====================================================================
-- Order status transitions and stock restoration
-- =====================================================================
create or replace function orders_status_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status is distinct from old.status then
    if old.status in ('cancelled','returned') then raise exception 'order_closed' using errcode = '42501'; end if;
    if new.status = 'returned' and old.status not in ('shipped','delivered') then raise exception 'invalid_transition' using errcode = '42501'; end if;
    if new.status in ('cancelled','returned') and not old.stock_restored then
      update products p set stock = p.stock + i.q from (select product_id, sum(quantity) q from order_items where order_id = old.id and variant_id is null and product_id is not null group by product_id) i where p.id = i.product_id and p.track_stock;
      update product_variants v set stock = v.stock + i.q from (select variant_id, sum(quantity) q from order_items where order_id = old.id and variant_id is not null group by variant_id) i where v.id = i.variant_id;
      insert into inventory_movements(store_id, product_id, variant_id, delta, reason, order_id)
        select store_id, product_id, variant_id, quantity, 'order_' || new.status::text, old.id from order_items where order_id = old.id and product_id is not null;
      new.stock_restored := true;
    end if;
  end if;
  return new;
end $$;
create trigger orders_guard before update on orders for each row execute function orders_status_guard();

-- review aggregates (approved reviews only)
create or replace function refresh_product_rating() returns trigger
language plpgsql security definer set search_path = public as $$
declare pid uuid := coalesce(new.product_id, old.product_id);
begin
  update products set rating_avg = coalesce((select round(avg(rating)::numeric, 2) from product_reviews where product_id = pid and status = 'approved'), 0),
                      rating_count = (select count(*) from product_reviews where product_id = pid and status = 'approved') where id = pid;
  return coalesce(new, old);
end $$;
create trigger reviews_rating after insert or update or delete on product_reviews for each row execute function refresh_product_rating();

-- =====================================================================
-- RLS
-- =====================================================================
do $$ declare t text; begin
  foreach t in array array['wilayas','communes','profiles','super_admins','merchants','platform_settings','platform_payment_methods','stores','store_settings',
    'store_payment_methods','store_domains','subscription_payments','subscriptions','staff_roles','staff_members','categories','products','product_variants','product_images',
    'inventory_movements','delivery_settings','delivery_wilayas','delivery_communes','coupons','customers','orders','order_items','coupon_usages','product_reviews','notifications','audit_logs']
  loop execute format('alter table %I enable row level security', t); end loop;
end $$;

-- global reference data
create policy wilayas_read on wilayas for select using (true);
create policy communes_read on communes for select using (true);
create policy communes_admin on communes for all to authenticated using (is_super_admin(auth.uid())) with check (is_super_admin(auth.uid()));
create policy staff_roles_read on staff_roles for select to authenticated using (true);

-- identity
create policy profiles_select on profiles for select to authenticated using (id = auth.uid() or is_super_admin(auth.uid()));
create policy profiles_update on profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke update on profiles from anon, authenticated; grant update (full_name, phone, language) on profiles to authenticated;
create policy superadmins_self on super_admins for select to authenticated using (user_id = auth.uid());
revoke insert, update, delete on super_admins from anon, authenticated;
create policy merchants_select on merchants for select to authenticated using (user_id = auth.uid() or is_super_admin(auth.uid()));
create policy merchants_update on merchants for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, update, delete on merchants from anon, authenticated; grant update (business_name) on merchants to authenticated;

-- platform
create policy pset_read on platform_settings for select using (is_public or is_super_admin(auth.uid()));
create policy pset_admin on platform_settings for all to authenticated using (is_super_admin(auth.uid())) with check (is_super_admin(auth.uid()));
create policy ppm_read on platform_payment_methods for select to authenticated using (is_active or is_super_admin(auth.uid()));
create policy ppm_admin on platform_payment_methods for all to authenticated using (is_super_admin(auth.uid())) with check (is_super_admin(auth.uid()));

-- stores: public columns for visitors of an operational store; owners/staff/admin see their rows
create policy stores_public on stores for select to anon, authenticated using (store_is_operational(id));
create policy stores_member on stores for select to authenticated using (is_member(id, auth.uid()) or is_super_admin(auth.uid()));
create policy stores_update on stores for update to authenticated using (can_write(id, 'settings.manage', auth.uid())) with check (can_write(id, 'settings.manage', auth.uid()));
revoke insert, update, delete on stores from anon, authenticated;
grant update (name, description, logo_path, banner_path, primary_color, contact_phone, whatsapp, contact_email, social, seo_title, seo_description, policies, terms) on stores to authenticated;
revoke select on stores from anon;
grant select (id, slug, name, description, logo_path, banner_path, primary_color, contact_phone, whatsapp, contact_email, social, seo_title, seo_description, policies, terms, status) on stores to anon;

create policy ss_public on store_settings for select to anon, authenticated using (store_is_operational(store_id) or is_member(store_id, auth.uid()) or is_super_admin(auth.uid()));
create policy ss_write on store_settings for update to authenticated using (can_write(store_id, 'settings.manage', auth.uid())) with check (can_write(store_id, 'settings.manage', auth.uid()));
revoke insert, delete on store_settings from anon, authenticated;
create policy spm_public on store_payment_methods for select to anon, authenticated using ((is_active and store_is_operational(store_id)) or is_member(store_id, auth.uid()));
create policy spm_write on store_payment_methods for all to authenticated using (can_write(store_id, 'settings.manage', auth.uid())) with check (can_write(store_id, 'settings.manage', auth.uid()));

-- custom domains (verified_at is set only by the verify-domain Edge Function with the service role)
create policy dom_select on store_domains for select to authenticated using (has_perm(store_id, 'settings.manage', auth.uid()) or is_super_admin(auth.uid()));
create policy dom_insert on store_domains for insert to authenticated with check (can_write(store_id, 'settings.manage', auth.uid()) and verified_at is null);
create policy dom_delete on store_domains for delete to authenticated using (can_write(store_id, 'settings.manage', auth.uid()) or is_super_admin(auth.uid()));
revoke update on store_domains from anon, authenticated;

-- subscriptions (platform fee)
create policy subs_select on subscriptions for select to authenticated using (is_store_owner(store_id, auth.uid()) or is_super_admin(auth.uid()));
revoke insert, update, delete on subscriptions from anon, authenticated;
create policy spay_select on subscription_payments for select to authenticated using (is_store_owner(store_id, auth.uid()) or is_super_admin(auth.uid()));
create policy spay_insert on subscription_payments for insert to authenticated with check (
  submitted_by = auth.uid() and is_store_owner(store_id, auth.uid()) and status = 'pending' and reviewed_at is null and reviewed_by is null
  and rejection_reason is null and admin_note is null
  and amount_dzd = platform_int('subscription_price_dzd', 500)
  and proof_path like auth.uid()::text || '/%'
  and exists (select 1 from platform_payment_methods m where m.method = subscription_payments.method and m.is_active)
  and (select status from stores where id = store_id) in ('pending','active','suspended')
  and not exists (select 1 from subscription_payments x where x.store_id = subscription_payments.store_id and x.status = 'pending'));
revoke update, delete on subscription_payments from anon, authenticated;

-- staff
create policy staff_select on staff_members for select to authenticated using (is_store_owner(store_id, auth.uid()) or user_id = auth.uid() or is_super_admin(auth.uid()));
create policy staff_owner_write on staff_members for all to authenticated using (is_store_owner(store_id, auth.uid()) and store_is_operational(store_id)) with check (is_store_owner(store_id, auth.uid()) and store_is_operational(store_id));
revoke insert on staff_members from anon, authenticated;   -- staff are added through add_staff()

-- catalogue
create policy cat_public on categories for select to anon, authenticated using ((is_active and store_is_operational(store_id)) or is_member(store_id, auth.uid()));
create policy cat_write on categories for all to authenticated using (can_write(store_id, 'products.manage', auth.uid())) with check (can_write(store_id, 'products.manage', auth.uid()));
create policy prod_public on products for select to anon, authenticated using ((is_published and store_is_operational(store_id) and product_in_plan(store_id, id)) or is_member(store_id, auth.uid()));
create policy prod_write on products for all to authenticated using (can_write(store_id, 'products.manage', auth.uid())) with check (can_write(store_id, 'products.manage', auth.uid()));
-- column-level grants (a column REVOKE has no effect on a table-level grant, so the table grant is dropped first)
revoke insert, update on products from anon, authenticated;
grant insert (store_id, category_id, title, description, video_url, price_dzd, sale_price_dzd, sku, track_stock, stock, low_stock_threshold, is_published, is_featured) on products to authenticated;
grant update (category_id, title, description, video_url, price_dzd, sale_price_dzd, sku, track_stock, low_stock_threshold, is_published, is_featured) on products to authenticated;   -- stock only via adjust_stock() / orders
create policy var_public on product_variants for select to anon, authenticated using (
  exists (select 1 from products p where p.id = product_id and ((p.is_published and store_is_operational(p.store_id) and product_in_plan(p.store_id, p.id)) or is_member(p.store_id, auth.uid()))));
create policy var_write on product_variants for all to authenticated using (can_write(store_id, 'products.manage', auth.uid())) with check (can_write(store_id, 'products.manage', auth.uid()));
create policy img_public on product_images for select to anon, authenticated using (
  exists (select 1 from products p where p.id = product_id and ((p.is_published and store_is_operational(p.store_id) and product_in_plan(p.store_id, p.id)) or is_member(p.store_id, auth.uid()))));
create policy img_write on product_images for all to authenticated using (can_write(store_id, 'products.manage', auth.uid())) with check (can_write(store_id, 'products.manage', auth.uid()));
create policy inv_select on inventory_movements for select to authenticated using (has_perm(store_id, 'inventory.manage', auth.uid()) or has_perm(store_id, 'products.manage', auth.uid()));
revoke insert, update, delete on inventory_movements from anon, authenticated;

-- delivery
create policy dset_select on delivery_settings for select to anon, authenticated using (store_is_operational(store_id) or is_member(store_id, auth.uid()));
create policy dset_write on delivery_settings for update to authenticated using (can_write(store_id, 'delivery.manage', auth.uid())) with check (can_write(store_id, 'delivery.manage', auth.uid()));
create policy dw_select on delivery_wilayas for select to anon, authenticated using (store_is_operational(store_id) or is_member(store_id, auth.uid()));
create policy dw_write on delivery_wilayas for all to authenticated using (can_write(store_id, 'delivery.manage', auth.uid())) with check (can_write(store_id, 'delivery.manage', auth.uid()));
create policy dc_select on delivery_communes for select to anon, authenticated using (store_is_operational(store_id) or is_member(store_id, auth.uid()));
create policy dc_write on delivery_communes for all to authenticated using (can_write(store_id, 'delivery.manage', auth.uid())) with check (can_write(store_id, 'delivery.manage', auth.uid()));
revoke insert, delete on delivery_settings from anon, authenticated;

-- coupons (customers never read the table; they validate through quote_order())
create policy coup_select on coupons for select to authenticated using (has_perm(store_id, 'coupons.manage', auth.uid()));
create policy coup_write on coupons for all to authenticated using (can_write(store_id, 'coupons.manage', auth.uid())) with check (can_write(store_id, 'coupons.manage', auth.uid()));
revoke insert, update on coupons from anon, authenticated;
grant insert (store_id, code, type, value, starts_at, expires_at, usage_limit, min_order_dzd, product_ids, category_ids, is_active) on coupons to authenticated;
grant update (code, type, value, starts_at, expires_at, usage_limit, min_order_dzd, product_ids, category_ids, is_active) on coupons to authenticated;
create policy cu_select on coupon_usages for select to authenticated using (has_perm(store_id, 'coupons.manage', auth.uid()));
revoke insert, update, delete on coupon_usages from anon, authenticated;

-- customers & orders: created only by place_order(); merchants read and update status/notes
create policy cust_select on customers for select to authenticated using (has_perm(store_id, 'orders.view', auth.uid()));
revoke insert, update, delete on customers from anon, authenticated;
create policy ord_select on orders for select to authenticated using (has_perm(store_id, 'orders.view', auth.uid()));
create policy ord_update on orders for update to authenticated using (can_write(store_id, 'orders.manage', auth.uid())) with check (can_write(store_id, 'orders.manage', auth.uid()));
revoke insert, update, delete on orders from anon, authenticated; revoke select on orders from anon;
grant update (status, internal_notes) on orders to authenticated;
create policy oi_select on order_items for select to authenticated using (has_perm(store_id, 'orders.view', auth.uid()));
revoke insert, update, delete on order_items from anon, authenticated;

-- reviews
create policy rev_public on product_reviews for select to anon, authenticated using ((status = 'approved' and store_is_operational(store_id)) or has_perm(store_id, 'reviews.moderate', auth.uid()));
create policy rev_moderate on product_reviews for update to authenticated using (can_write(store_id, 'reviews.moderate', auth.uid())) with check (can_write(store_id, 'reviews.moderate', auth.uid()));
revoke insert, update, delete on product_reviews from anon, authenticated; grant update (status) on product_reviews to authenticated;
revoke select on product_reviews from anon;
grant select (id, store_id, product_id, order_item_id, customer_name, rating, comment, photo_path, status, reported, created_at) on product_reviews to anon;

-- notifications / audit
create policy notif_select on notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke insert, delete on notifications from anon, authenticated; revoke update on notifications from authenticated; grant update (read_at) on notifications to authenticated;
create policy audit_select on audit_logs for select to authenticated using (is_store_owner(store_id, auth.uid()) or is_super_admin(auth.uid()));
revoke insert, update, delete on audit_logs from anon, authenticated;

-- =====================================================================
-- Storage (paths are <store_id>/... or <user_id>/...)
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('store-assets',   'store-assets',   true,  5242880, array['image/jpeg','image/png','image/webp']),
  ('review-photos',  'review-photos',  true,  2097152, array['image/jpeg','image/png','image/webp']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg','image/png','image/webp']),
  ('platform-assets','platform-assets',true,  2097152, array['image/jpeg','image/png','image/webp','image/svg+xml'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create or replace function folder_uuid(name text) returns uuid language plpgsql immutable as $$
begin return ((string_to_array(name, '/'))[1])::uuid; exception when others then return null; end $$;

create policy "store assets insert" on storage.objects for insert to authenticated with check (
  bucket_id = 'store-assets' and (can_write(folder_uuid(name), 'products.manage', auth.uid()) or can_write(folder_uuid(name), 'settings.manage', auth.uid())));
create policy "store assets delete" on storage.objects for delete to authenticated using (
  bucket_id = 'store-assets' and (can_write(folder_uuid(name), 'products.manage', auth.uid()) or can_write(folder_uuid(name), 'settings.manage', auth.uid())));
create policy "proofs insert" on storage.objects for insert to authenticated with check (bucket_id = 'payment-proofs' and folder_uuid(name) = auth.uid());
create policy "proofs read" on storage.objects for select to authenticated using (bucket_id = 'payment-proofs' and (folder_uuid(name) = auth.uid() or is_super_admin(auth.uid())));
create policy "review photos insert" on storage.objects for insert to anon, authenticated with check (bucket_id = 'review-photos');
create policy "platform assets admin" on storage.objects for all to authenticated using (bucket_id = 'platform-assets' and is_super_admin(auth.uid())) with check (bucket_id = 'platform-assets' and is_super_admin(auth.uid()));

alter publication supabase_realtime add table notifications, orders;
