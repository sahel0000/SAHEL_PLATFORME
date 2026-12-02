/* eslint-disable @typescript-eslint/no-explicit-any -- thin data-access layer; row shapes are validated by Postgres (RLS + constraints), not by TypeScript */
import { db } from '@/lib/supabase';
import type { Category, Product, Store, Variant, Wilaya } from '@/types';

const ok = <T,>(r: { data: T | null; error: { message: string } | null }): T => { if (r.error) throw new Error(r.error.message); return r.data as T; };
const PUBLIC_STORE = 'id,slug,name,description,logo_path,banner_path,primary_color,contact_phone,whatsapp,contact_email,social,seo_title,seo_description,policies,terms,status';
export const rpc = async <T = any,>(fn: string, args?: Record<string, unknown>) => ok(await db().rpc(fn, args)) as T;

// ---------- reference ----------
export const wilayas = async () => ok(await db().from('wilayas').select('code,name_ar,name_fr').eq('is_active', true).order('code')) as Wilaya[];
export const platformSettings = async () => Object.fromEntries((ok(await db().from('platform_settings').select('key,value').eq('is_public', true)) as any[]).map((r) => [r.key, r.value])) as Record<string, any>;

// ---------- profile / my stores ----------
export const getProfile = async (id: string) => ok(await db().from('profiles').select('id,full_name,phone,language,is_suspended').eq('id', id).single()) as any;
export const updateProfile = async (id: string, v: Record<string, unknown>) => ok(await db().from('profiles').update(v).eq('id', id));
export async function myStores(uid: string) {
  const staff = ok(await db().from('staff_members').select('store_id,role,permissions,is_active').eq('user_id', uid).eq('is_active', true)) as any[];
  const ids = staff.map((s) => s.store_id);
  const rows = ok(await db().from('stores').select('*').or(ids.length ? `owner_id.eq.${uid},id.in.(${ids.join(',')})` : `owner_id.eq.${uid}`).order('created_at')) as any[];
  return rows.map((s) => ({ ...s, isOwner: s.owner_id === uid, perms: s.owner_id === uid ? null : (staff.find((x) => x.store_id === s.id)?.permissions ?? []) as string[] | null })) as (Store & { owner_id: string; isOwner: boolean; perms: string[] | null; created_at: string })[];
}
export const requestStore = (name: string, slug: string, phone: string) => rpc<string>('request_store', { p_name: name, p_slug: slug, p_phone: phone || null });
export const subscriptionState = (id: string) => rpc<string>('subscription_state', { sid: id });
export const updateStore = async (id: string, v: Record<string, unknown>) => ok(await db().from('stores').update(v).eq('id', id));

// ---------- subscription (platform fee) ----------
export const platformPayMethods = async () => ok(await db().from('platform_payment_methods').select('*')) as any[];
export const storePayments = async (storeId: string) => ok(await db().from('subscription_payments').select('*').eq('store_id', storeId).order('submitted_at', { ascending: false })) as any[];
export const storeSubscriptions = async (storeId: string) => ok(await db().from('subscriptions').select('*').eq('store_id', storeId).order('expires_at', { ascending: false })) as any[];
export const submitSubPayment = async (v: Record<string, unknown>) => ok(await db().from('subscription_payments').insert(v));
export const signedProof = async (path: string) => (await db().storage.from('payment-proofs').createSignedUrl(path, 300)).data?.signedUrl ?? null;

// ---------- store config ----------
export const storeSettings = async (id: string) => ok(await db().from('store_settings').select('*').eq('store_id', id).single()) as any;
export const updateStoreSettings = async (id: string, v: Record<string, unknown>) => ok(await db().from('store_settings').update(v).eq('store_id', id));
export const storePaymentMethods = async (id: string) => ok(await db().from('store_payment_methods').select('*').eq('store_id', id)) as any[];
export const savePaymentMethod = async (v: Record<string, unknown>) => ok(await db().from('store_payment_methods').upsert(v));
export const storeDomains = async (id: string) => ok(await db().from('store_domains').select('*').eq('store_id', id).order('created_at')) as any[];
export const addDomain = async (storeId: string, domain: string) => ok(await db().from('store_domains').insert({ store_id: storeId, domain: domain.trim().toLowerCase() }));
export const removeDomain = async (id: string) => ok(await db().from('store_domains').delete().eq('id', id));
export const verifyDomain = async (domainId: string) => { const r = await db().functions.invoke('verify-domain', { body: { domain_id: domainId } }); if (r.error) throw new Error(r.error.message); return r.data as { verified: boolean; error?: string }; };

// ---------- catalogue (merchant) ----------
export const categories = async (storeId: string) => ok(await db().from('categories').select('*').eq('store_id', storeId).order('sort_order')) as Category[];
export const saveCategory = async (v: Record<string, unknown>) => ok(await db().from('categories').upsert(v));
export const deleteCategory = async (id: string) => ok(await db().from('categories').delete().eq('id', id));
export const merchantProducts = async (storeId: string) => ok(await db().from('products').select('*, product_images(id,path,color,sort_order), product_variants(*)').eq('store_id', storeId).order('created_at', { ascending: false })) as Product[];
// NOTE: no upsert here. PostgREST upsert = INSERT .. ON CONFLICT DO UPDATE, which needs UPDATE privilege on every column sent
// (id, store_id, stock are deliberately NOT updatable) -> "permission denied" / "غير مسموح". So: UPDATE for edits, INSERT for new rows.
export const saveProduct = async (v: Record<string, unknown>) => {
  const { id, store_id: _s, stock: _st, ...patch } = v; void _s; void _st;
  if (typeof id === 'string') { ok(await db().from('products').update(patch).eq('id', id)); return id; }
  const r = ok(await db().from('products').insert(v).select('id').single()) as { id: string }; return r.id;
};
export const deleteProduct = async (id: string) => ok(await db().from('products').delete().eq('id', id));
export const saveVariant = async (v: Record<string, unknown>) => ok(await db().from('product_variants').upsert(v));
export const deleteVariant = async (id: string) => ok(await db().from('product_variants').delete().eq('id', id));
export const addProductImage = async (v: Record<string, unknown>) => ok(await db().from('product_images').insert(v));
export const setProductImage = async (id: string, patch: { color?: string | null; sort_order?: number }) => ok(await db().from('product_images').update(patch).eq('id', id));
export const deleteProductImage = async (id: string) => ok(await db().from('product_images').delete().eq('id', id));
export const adjustStock = (product: string, variant: string | null, delta: number, reason: string) => rpc('adjust_stock', { p_product: product, p_variant: variant, p_delta: delta, p_reason: reason });
export const inventoryMovements = async (storeId: string) => ok(await db().from('inventory_movements').select('*').eq('store_id', storeId).order('created_at', { ascending: false }).limit(100)) as any[];

// ---------- orders ----------
export const merchantOrders = async (storeId: string) => ok(await db().from('orders').select('*, order_items(*)').eq('store_id', storeId).order('created_at', { ascending: false }).limit(1000)) as any[];
export const updateOrder = async (id: string, v: { status?: string; internal_notes?: string }) => ok(await db().from('orders').update(v).eq('id', id));

// ---------- delivery ----------
export const deliveryWilayas = async (storeId: string) => ok(await db().from('delivery_wilayas').select('*').eq('store_id', storeId).order('wilaya_code')) as any[];
export const saveDeliveryRows = async (rows: Record<string, unknown>[]) => ok(await db().from('delivery_wilayas').upsert(rows));
export const deliverySettings = async (storeId: string) => ok(await db().from('delivery_settings').select('*').eq('store_id', storeId).single()) as any;
export const updateDeliverySettings = async (storeId: string, v: Record<string, unknown>) => ok(await db().from('delivery_settings').update(v).eq('store_id', storeId));

// ---------- coupons / reviews / staff ----------
export const coupons = async (storeId: string) => ok(await db().from('coupons').select('*').eq('store_id', storeId).order('created_at', { ascending: false })) as any[];
export const saveCoupon = async (v: Record<string, unknown>) => ok(await db().from('coupons').upsert(v));
export const deleteCoupon = async (id: string) => ok(await db().from('coupons').delete().eq('id', id));
export const merchantReviews = async (storeId: string) => ok(await db().from('product_reviews').select('*, products(title)').eq('store_id', storeId).order('created_at', { ascending: false }).limit(200)) as any[];
export const setReviewStatus = async (id: string, status: string) => ok(await db().from('product_reviews').update({ status }).eq('id', id));
export const staffRoles = async () => ok(await db().from('staff_roles').select('*')) as any[];
export const staffMembers = async (storeId: string) => ok(await db().from('staff_members').select('*').eq('store_id', storeId)) as any[];
export const addStaff = (storeId: string, email: string, role: string) => rpc('add_staff', { p_store: storeId, p_email: email, p_role: role });
export const updateStaff = async (id: string, v: Record<string, unknown>) => ok(await db().from('staff_members').update(v).eq('id', id));
export const removeStaff = async (id: string) => ok(await db().from('staff_members').delete().eq('id', id));
export const storeAudit = async (storeId: string) => ok(await db().from('audit_logs').select('*').eq('store_id', storeId).order('created_at', { ascending: false }).limit(100)) as any[];

// ---------- notifications ----------
export const notifications = async () => ok(await db().from('notifications').select('*').order('created_at', { ascending: false }).limit(60)) as any[];
export const markRead = async (id: string) => ok(await db().from('notifications').update({ read_at: new Date().toISOString() }).eq('id', id));
export const markAllRead = async (uid: string) => ok(await db().from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', uid).is('read_at', null));
export const unreadCount = async () => (await db().from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null)).count ?? 0;

// ---------- analytics ----------
export const overview = (storeId: string, from: string, to: string) => rpc<any>('store_overview', { p_store: storeId, p_from: from, p_to: to });
export const salesSeries = (storeId: string, from: string, to: string, bucket: string) => rpc<any[]>('sales_series', { p_store: storeId, p_from: from, p_to: to, p_bucket: bucket });
export const topProducts = (storeId: string, from: string, to: string) => rpc<any[]>('top_products', { p_store: storeId, p_from: from, p_to: to, p_limit: 8 });
export const revenueByWilaya = (storeId: string, from: string, to: string) => rpc<any[]>('revenue_by_wilaya', { p_store: storeId, p_from: from, p_to: to });
export const couponPerformance = (storeId: string, from: string, to: string) => rpc<any[]>('coupon_performance', { p_store: storeId, p_from: from, p_to: to });

// ---------- public storefront (anonymous) ----------
export const resolveStoreByHost = async (host: string) => (await db().rpc('resolve_store', { p_host: host })).data as string | null;
export const storeBySlug = async (slug: string) => ok(await db().from('stores').select(PUBLIC_STORE).eq('slug', slug).maybeSingle()) as Store | null;
export const shopCategories = async (storeId: string) => ok(await db().from('categories').select('id,name,slug,sort_order,is_active').eq('store_id', storeId).eq('is_active', true).order('sort_order')) as Category[];
export const shopProducts = async (storeId: string, f: { q?: string; category?: string; featured?: boolean } = {}) => {
  let q = db().from('products').select('id,store_id,category_id,title,price_dzd,sale_price_dzd,is_featured,rating_avg,rating_count,stock,track_stock,created_at, product_images(id,path,color,sort_order), product_variants(id,stock,is_available)').eq('store_id', storeId).eq('is_published', true).order('created_at', { ascending: false });
  if (f.q) q = q.ilike('title', `%${f.q.replace(/[%,()]/g, ' ')}%`); if (f.category) q = q.eq('category_id', f.category); if (f.featured) q = q.eq('is_featured', true);
  return ok(await q) as Product[];
};
export const shopProduct = async (id: string) => ok(await db().from('products').select('id,store_id,category_id,title,description,video_url,price_dzd,sale_price_dzd,sku,track_stock,stock,is_featured,rating_avg,rating_count, product_images(id,path,color,sort_order), product_variants(id,product_id,attributes,sku,price_dzd,stock,image_path,is_available)').eq('id', id).eq('is_published', true).maybeSingle()) as (Product & { product_variants: Variant[] }) | null;
export const shopReviews = async (productId: string, sort: 'new' | 'top') => { let q = db().from('product_reviews').select('id,customer_name,rating,comment,photo_path,created_at').eq('product_id', productId); q = sort === 'top' ? q.order('rating', { ascending: false }) : q.order('created_at', { ascending: false }); return ok(await q.limit(50)) as any[]; };
export const shopDelivery = async (storeId: string) => ok(await db().from('delivery_wilayas').select('wilaya_code,is_available,home_price,office_price,eta_days_min,eta_days_max').eq('store_id', storeId).eq('is_available', true)) as any[];
export const shopDeliverySettings = async (storeId: string) => ok(await db().from('delivery_settings').select('home_enabled,office_enabled').eq('store_id', storeId).single()) as { home_enabled: boolean; office_enabled: boolean };
export const shopStoreSettings = async (storeId: string) => ok(await db().from('store_settings').select('free_delivery_threshold,delivery_conditions').eq('store_id', storeId).single()) as { free_delivery_threshold: number | null; delivery_conditions: string | null };
export const shopPaymentMethods = async (storeId: string) => ok(await db().from('store_payment_methods').select('method,label,account_holder,account_number,instructions').eq('store_id', storeId).eq('is_active', true)) as any[];
export const communesOf = async (wilaya: number) => ok(await db().from('communes').select('id,name_ar,name_fr').eq('wilaya_code', wilaya).order('name_fr')) as any[];
export const quote = (store: string, items: any[], wilaya: number, delivery: string, coupon: string | null) => rpc<any>('quote_order', { p_store: store, p_items: items, p_wilaya: wilaya, p_delivery: delivery, p_coupon: coupon });
export const placeOrder = (store: string, items: any[], customer: Record<string, unknown>, delivery: string, payment: string, coupon: string | null) => rpc<any>('place_order', { p_store: store, p_items: items, p_customer: customer, p_delivery: delivery, p_payment: payment, p_coupon: coupon });
export const trackOrder = (reference: string, phone: string) => rpc<any>('track_order', { p_reference: reference, p_phone: phone });
export const submitReview = (reference: string, phone: string, item: string, rating: number, comment: string, photo: string | null) => rpc('submit_review', { p_reference: reference, p_phone: phone, p_order_item: item, p_rating: rating, p_comment: comment, p_photo: photo });
export const reportReview = (id: string, reason: string) => rpc('report_review', { p_review: id, p_reason: reason });

// ---------- super admin ----------
export const adminOverview = () => rpc<any>('admin_overview');
export const adminStores = async () => ok(await db().from('stores').select('id,slug,name,status,owner_id,created_at,contact_phone')) as any[];
export const adminProfiles = async () => ok(await db().from('profiles').select('id,full_name,phone,created_at,is_suspended').order('created_at', { ascending: false }).limit(500)) as any[];
export const adminMerchants = async () => ok(await db().from('merchants').select('user_id,business_name,is_suspended,created_at')) as any[];
export const adminPayments = async (status: string) => ok(await db().from('subscription_payments').select('*, stores(name,slug)').eq('status', status).order('submitted_at', { ascending: false }).limit(200)) as any[];
export const adminReviewPayment = (id: string, approve: boolean, reason: string | null, note: string | null) => rpc('admin_review_payment', { p_payment: id, p_approve: approve, p_reason: reason, p_note: note });
export const adminSetStoreStatus = (id: string, status: string, reason: string | null) => rpc('admin_set_store_status', { p_store: id, p_status: status, p_reason: reason });
export const adminExtend = (id: string, days: number, note: string) => rpc('admin_extend_subscription', { p_store: id, p_days: days, p_note: note });
export const adminSuspendSub = (id: string, v: boolean) => rpc('admin_set_subscription_suspended', { p_store: id, p_suspended: v });
export const adminSuspendMerchant = (id: string, v: boolean) => rpc('admin_set_merchant_suspended', { p_user: id, p_suspended: v });
export const adminSubscriptions = async () => ok(await db().from('subscriptions').select('*, stores(name,slug)').order('expires_at', { ascending: false }).limit(300)) as any[];
export const adminAllSettings = async () => ok(await db().from('platform_settings').select('key,value,is_public')) as any[];
export const adminSaveSetting = async (key: string, value: unknown, is_public = true) => ok(await db().from('platform_settings').upsert({ key, value, is_public }));
export const adminSavePayMethod = async (v: Record<string, unknown>) => ok(await db().from('platform_payment_methods').upsert(v));
export const adminAudit = async () => ok(await db().from('audit_logs').select('*, stores(name)').order('created_at', { ascending: false }).limit(150)) as any[];
export const adminReportedReviews = async () => ok(await db().from('product_reviews').select('id,store_id,rating,comment,report_reason,status,created_at').eq('reported', true).order('created_at', { ascending: false })) as any[];
