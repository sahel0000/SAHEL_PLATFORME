-- Sahel — least-privilege hardening. Defence in depth on top of RLS: nothing is reachable unless explicitly granted.

-- 1) Functions: nobody can execute anything by default (PostgreSQL grants EXECUTE to PUBLIC otherwise)
revoke execute on all functions in schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
-- helpers evaluated inside RLS policies (each only answers for the calling user)
grant execute on function is_super_admin(uuid), is_store_owner(uuid,uuid), store_is_operational(uuid), store_is_paid(uuid), has_perm(uuid,text,uuid), is_member(uuid,uuid),
  can_write(uuid,text,uuid), product_in_plan(uuid,uuid), platform_int(text,int), folder_uuid(text) to anon, authenticated;
-- public storefront RPCs (guest checkout)
grant execute on function quote_order(uuid,jsonb,int,delivery_type,text), place_order(uuid,jsonb,jsonb,delivery_type,text,text), track_order(text,text),
  submit_review(text,text,uuid,int,text,text), report_review(uuid,text), resolve_store(text,text) to anon, authenticated;
-- signed-in RPCs (each re-checks authorization internally)
grant execute on function request_store(text,text,text), subscription_state(uuid), add_staff(uuid,text,text), adjust_stock(uuid,uuid,int,text),
  store_overview(uuid,timestamptz,timestamptz), sales_series(uuid,timestamptz,timestamptz,text), top_products(uuid,timestamptz,timestamptz,int),
  revenue_by_wilaya(uuid,timestamptz,timestamptz), coupon_performance(uuid,timestamptz,timestamptz),
  admin_review_payment(uuid,boolean,text,text), admin_set_store_status(uuid,store_status,text), admin_extend_subscription(uuid,int,text),
  admin_set_subscription_suspended(uuid,boolean), admin_set_merchant_suspended(uuid,boolean), admin_overview() to authenticated;

-- 2) Tables: anonymous visitors get read access only to storefront data; everything else is closed
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;
grant select on wilayas, communes, platform_settings, store_settings, store_payment_methods, categories, products, product_variants, product_images, delivery_settings, delivery_wilayas, delivery_communes to anon;
grant select (id, slug, name, description, logo_path, banner_path, primary_color, contact_phone, whatsapp, contact_email, social, seo_title, seo_description, policies, terms, status) on stores to anon;
grant select (id, store_id, product_id, order_item_id, customer_name, rating, comment, photo_path, status, reported, created_at) on product_reviews to anon;
-- signed-in users never need these dangerous privileges
revoke truncate, references, trigger on all tables in schema public from authenticated;
alter default privileges in schema public revoke all on tables from authenticated;
revoke all on all sequences in schema public from anon, authenticated;
