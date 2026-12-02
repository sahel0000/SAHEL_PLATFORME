import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import fs from 'fs';
const db = new PGlite({ extensions: { pg_trgm, pgcrypto } });
const root = new URL('../../', import.meta.url).pathname;
await db.exec(fs.readFileSync(new URL('./supabase-stub.sql', import.meta.url), 'utf8'));
for (const f of fs.readdirSync(root + 'supabase/migrations').sort()) await db.exec(fs.readFileSync(root + 'supabase/migrations/' + f, 'utf8'));
await db.exec(fs.readFileSync(root + 'supabase/seed.sql', 'utf8'));
console.log('migrations + seed OK');
const M1='11111111-1111-1111-1111-111111111111', M2='22222222-2222-2222-2222-222222222222', AD='33333333-3333-3333-3333-333333333333', ST='44444444-4444-4444-4444-444444444444';
await db.exec(`insert into auth.users(id,email,raw_user_meta_data) values ('${M1}','m1@x.dz','{"full_name":"Merchant One"}'),('${M2}','m2@x.dz','{"full_name":"Merchant Two"}'),('${AD}','ad@x.dz','{"full_name":"Admin"}'),('${ST}','staff@x.dz','{"full_name":"Staff Person"}');
insert into super_admins values ('${AD}'); update platform_payment_methods set is_active=true, account_holder='Test', account_number='000' where method='ccp';`);
const run = async (role, u, sql) => { await db.exec(`set role ${role}; select set_config('request.jwt.sub','${u ?? ''}',false);`); try { const r = await db.query(sql); return { ok: true, rows: r.rows }; } catch (e) { return { ok: false, err: e.message }; } finally { await db.exec('reset role'); } };
const as = (u, sql) => run('authenticated', u, sql); const anon = (sql) => run('anon', null, sql);
let fails = 0; const t = (n, c) => { console.log(c ? 'PASS' : 'FAIL', n); if (!c) fails++; };
const q = async (sql) => (await db.query(sql)).rows;

// ---- store request ----
t('profiles auto-created', (await q('select count(*)::int c from profiles'))[0].c === 4);
t('reserved slug rejected', !(await as(M1, `select request_store('X Shop','admin')`)).ok);
const r1 = await as(M1, `select request_store('Boutique Alpha','alpha','0550123456') id`); t('merchant requests store', r1.ok);
const S1 = r1.rows[0].id;
t('invalid slug rejected', !(await as(M2, `select request_store('Bad','A')`)).ok);
t('duplicate slug rejected', !(await as(M2, `select request_store('Other','alpha')`)).ok);
const r2 = await as(M2, `select request_store('Boutique Beta','beta') id`); const S2 = r2.rows[0].id;
t('69 delivery rows, none available, no invented prices', (await q(`select count(*)::int c from delivery_wilayas where store_id='${S1}' and not is_available and home_price is null and office_price is null`))[0].c === 69);
t('admin notified of new stores', (await as(AD, `select 1 from notifications where type='store_created'`)).rows.length === 2);
t('store is online immediately on the free plan (no approval)', (await anon(`select slug from stores`)).rows.length === 2);
t('new store starts on the free plan', (await as(M1, `select subscription_state('${S1}') s`)).rows[0].s === 'free');
t('merchant cannot change store status', !(await as(M1, `update stores set status='suspended' where id='${S1}'`)).ok);
t('merchant cannot change slug or owner', !(await as(M1, `update stores set slug='hacked' where id='${S1}'`)).ok && !(await as(M1, `update stores set owner_id='${M2}' where id='${S1}'`)).ok);
t('cannot self-grant super admin', !(await as(M1, `insert into super_admins values ('${M1}')`)).ok);

// ---- catalogue ----
const cat = await as(M1, `insert into categories(store_id,name,slug) values ('${S1}','Shoes','shoes') returning id`); t('merchant creates category', cat.ok); const CAT = cat.rows[0].id;
const pr = await as(M1, `insert into products(store_id,category_id,title,price_dzd,sale_price_dzd,track_stock,stock,is_published) values ('${S1}','${CAT}','Sneakers',5000,4500,true,0,true) returning id`); t('merchant creates product', pr.ok); const P1 = pr.rows[0].id;
const v1 = await as(M1, `insert into product_variants(store_id,product_id,attributes,stock,sku) values ('${S1}','${P1}','{"color":"Black","size":"42"}',3,'SN-B-42') returning id`); const V1 = v1.rows[0].id;
const v2 = await as(M1, `insert into product_variants(store_id,product_id,attributes,stock,price_dzd) values ('${S1}','${P1}','{"color":"White","size":"42"}',0,5200) returning id`); const V2 = v2.rows[0].id;
await as(M1, `insert into products(store_id,title,price_dzd,is_published) values ('${S1}','Hidden',100,false)`);
// regression: PostgREST upsert (ON CONFLICT DO UPDATE) touches id/store_id => 'permission denied'. The app must use plain UPDATE / INSERT.
t('upsert on products is refused (why saveProduct must not upsert)', !(await as(M1, `insert into products(id,store_id,title,price_dzd) values ('${P1}','${S1}','X',1) on conflict (id) do update set store_id=excluded.store_id, title=excluded.title, price_dzd=excluded.price_dzd`)).ok);
t('plain UPDATE of an own product works (edit / publish toggle)', (await as(M1, `update products set title='Sneakers', is_published=true where id='${P1}'`)).ok);
t('product image can be tagged with a color', (await as(M1, `insert into product_images(store_id,product_id,path,color,sort_order) values ('${S1}','${P1}','a/b.jpg','Rouge',0)`)).ok);
t('visitors see only published products', (await anon(`select title from products`)).rows.map(r => r.title).join() === 'Sneakers');
t('visitors see variants of published products', (await anon(`select id from product_variants`)).rows.length === 2);
t('other merchant cannot edit my product', (await as(M2, `update products set title='Hacked' where id='${P1}' returning id`)).rows?.length === 0);
t('other merchant sees only own (none) hidden products', (await as(M2, `select * from products where title='Hidden'`)).rows.length === 0);
t('merchant cannot rewrite stock directly via status of rating', !(await as(M1, `update products set rating_avg=5 where id='${P1}'`)).ok);
t('adjust_stock works and logs movement', (await as(M1, `select adjust_stock('${P1}','${V2}',2,'restock')`)).ok && (await q(`select count(*)::int c from inventory_movements where variant_id='${V2}'`))[0].c === 1);
t('negative stock refused', !(await as(M1, `select adjust_stock('${P1}','${V2}',-99,'x')`)).ok);
await as(M1, `select adjust_stock('${P1}','${V2}',-2,'undo')`);

t('cannot attach a variant to another merchant product', !(await as(M2, `insert into product_variants(store_id,product_id,attributes) values ('${S2}','${P1}','{"a":"b"}')`)).ok);
t('cannot use another merchant category', !(await as(M2, `insert into products(store_id,category_id,title,price_dzd) values ('${S2}','${CAT}','X',1)`)).ok);
t('cannot fake rating on insert', !(await as(M1, `insert into products(store_id,title,price_dzd,rating_avg) values ('${S1}','Fake',1,5)`)).ok);
// ---- free plan: 3 products, then 500 DZD / 30 days ----
await as(M1, `insert into products(store_id,title,price_dzd) values ('${S1}','Third',300)`);
t('free plan refuses a 4th product', !(await as(M1, `insert into products(store_id,title,price_dzd) values ('${S1}','Fourth',400)`)).ok);
t('free plan limit is per store', (await as(M2, `insert into products(store_id,title,price_dzd) values ('${S2}','B1',1)`)).ok);
// ---- subscription payment ----
const pay = (amt, m, ref='REF-1') => `insert into subscription_payments(store_id,submitted_by,amount_dzd,method,reference,proof_path) values ('${S1}','${M1}',${amt},'${m}','${ref}','${M1}/p.png') returning id`;
t('wrong amount rejected', !(await as(M1, pay(100, 'ccp'))).ok);
t('inactive method rejected', !(await as(M1, pay(500, 'baridimob'))).ok);
t('foreign store payment rejected', !(await as(M2, pay(500, 'ccp'))).ok);
const p = await as(M1, pay(500, 'ccp')); t('merchant submits 500 DZD payment', p.ok);
const PID = p.rows[0].id;
t('second pending payment blocked', !(await as(M1, pay(500, 'ccp', 'REF-2'))).ok);
t('subscription not active before approval', (await q(`select store_is_paid('${S1}') p`))[0].p === false);
t('other merchant cannot see payment', (await as(M2, `select * from subscription_payments`)).rows.length === 0);
t('merchant cannot approve', !(await as(M1, `select admin_review_payment('${PID}', true)`)).ok);
t('merchant cannot update payment status', !(await as(M1, `update subscription_payments set status='approved'`)).ok);
t('admin approves payment', (await as(AD, `select admin_review_payment('${PID}', true, null, 'ok')`)).ok);
t('store paid after approval', (await q(`select store_is_paid('${S1}') p`))[0].p === true);
t('subscription lasts exactly 30 days', (await q(`select (expires_at = starts_at + interval '30 days') ok from subscriptions where store_id='${S1}'`))[0].ok === true);
t('double review blocked', !(await as(AD, `select admin_review_payment('${PID}', false, 'abc')`)).ok);
t('visitor sees store public data', (await anon(`select slug, name from stores where slug='alpha'`)).rows[0]?.slug === 'alpha');
t('visitor cannot read owner_id', !(await anon(`select owner_id from stores`)).ok);

t('paid plan allows more than 3 products', (await as(M1, `insert into products(store_id,title,price_dzd,is_published,track_stock,stock) values ('${S1}','Fourth',400,true,true,5) returning id`)).ok);
const P4 = (await q(`select id from products where title='Fourth'`))[0].id;
t('paid: all published products visible', (await anon(`select title from products where store_id='${S1}'`)).rows.map(r => r.title).sort().join() === 'Fourth,Sneakers');
// ---- delivery, payments config, coupons ----
await as(M1, `update delivery_wilayas set is_available=true, home_price=600, office_price=400 where store_id='${S1}' and wilaya_code=16`);
await as(M1, `update store_payment_methods set is_active=true where store_id='${S1}' and method='cod'`);
t('other merchant cannot edit my delivery prices', (await as(M2, `update delivery_wilayas set home_price=1 where store_id='${S1}' returning 1`)).rows?.length === 0);
t('visitors see payment methods that are active only', (await anon(`select method from store_payment_methods`)).rows.map(r => r.method).join() === 'cod');
const cp = await as(M1, `insert into coupons(store_id,code,type,value,min_order_dzd,usage_limit) values ('${S1}','SAVE10','percent',10,1000,1) returning id`); t('merchant creates coupon', cp.ok);
await as(M1, `insert into coupons(store_id,code,type) values ('${S1}','FREESHIP','free_delivery')`);
t('visitors cannot read coupons', !(await anon(`select id from coupons`)).ok || (await anon(`select id from coupons`)).rows.length === 0);
t('merchant cannot forge coupon usage count', !(await as(M1, `update coupons set used_count=0`)).ok);
t('other merchant cannot read my coupons', (await as(M2, `select * from coupons`)).rows.length === 0);
const items = (v, n=1) => JSON.stringify([{ product_id: P1, variant_id: v, quantity: n }]);
const quote = async (extra='null', w=16, d='home') => (await anon(`select quote_order('${S1}','${items(V1)}'::jsonb,${w},'${d}',${extra}) j`));
const q0 = await quote(); t('quote: price = sale price + merchant home delivery', q0.rows?.[0].j.total_dzd === 5100 && q0.rows[0].j.delivery_price_dzd === 600);
t('quote: office delivery price', (await quote('null',16,'office')).rows?.[0].j.delivery_price_dzd === 400);
t('quote: percent coupon', (await quote(`'save10'`)).rows?.[0].j.discount_dzd === 450);
t('quote: free-delivery coupon', (await quote(`'FREESHIP'`)).rows?.[0].j.delivery_price_dzd === 0);
t('quote: unknown coupon rejected', !(await quote(`'NOPE'`)).ok);
t('quote: wilaya not served rejected', !(await quote('null', 31)).ok);
await as(M1, `update store_settings set free_delivery_threshold=4000 where store_id='${S1}'`);
t('free delivery above threshold', (await quote()).rows?.[0].j.delivery_price_dzd === 0);
await as(M1, `update store_settings set free_delivery_threshold=null where store_id='${S1}'`);

// ---- guest checkout ----
const cust = (o={}) => JSON.stringify({ name: 'Ali Ben', phone: '0661234567', wilaya: 16, commune: 'Bab Ezzouar', address: 'Cite 10, Bt 3', ...o });
const place = (v, n, c='{}', pm='cod', coupon='null') => anon(`select place_order('${S1}','${items(v, n)}'::jsonb,'${c}'::jsonb,'home','${pm}',${coupon}) j`);
t('bad phone rejected', !(await place(V1, 1, cust({ phone: '123' }))).ok);
t('inactive payment method rejected', !(await place(V1, 1, cust(), 'ccp')).ok);
t('out of stock variant rejected', !(await place(V2, 1, cust())).ok);
t('quantity above stock rejected', !(await place(V1, 5, cust())).ok);
t('missing variant rejected', !(await anon(`select place_order('${S1}','[{"product_id":"${P1}","quantity":1}]'::jsonb,'${cust()}'::jsonb,'home','cod',null)`)).ok);
const o1 = await place(V1, 2, cust(), 'cod', `'SAVE10'`); t('guest places order with coupon (no account/email)', o1.ok);
const ord = o1.rows[0].j; const OID = ord.order_id;
t('order totals computed server-side', ord.subtotal_dzd === 9000 && ord.discount_dzd === 900 && ord.total_dzd === 8700 && ord.order_number === 1);
t('reference number returned', /^[A-F0-9]{10}$/.test(ord.reference));
t('stock decremented', (await q(`select stock from product_variants where id='${V1}'`))[0].stock === 1);
t('coupon usage limit enforced', !(await place(V1, 1, cust(), 'cod', `'SAVE10'`)).ok);
t('merchant sees order and notification', (await as(M1, `select * from orders`)).rows.length === 1 && (await as(M1, `select * from notifications where type='new_order'`)).rows.length === 1);
t('low-stock notification created', (await as(M1, `select * from notifications where type='low_stock'`)).rows.length >= 1);
t('other merchant cannot see order', (await as(M2, `select * from orders`)).rows.length === 0 && (await as(M2, `select * from order_items`)).rows.length === 0 && (await as(M2, `select * from customers`)).rows.length === 0);
t('visitors cannot list orders', !(await anon(`select id from orders`)).ok);
t('customer upserted by phone', (await q(`select orders_count from customers where phone='0661234567'`))[0].orders_count === 1);
t('order can be tracked with reference + phone', (await anon(`select track_order('${ord.reference}','0661234567') j`)).rows[0].j.status === 'new');
t('tracking with wrong phone returns nothing', (await anon(`select track_order('${ord.reference}','0771234567') j`)).rows[0].j === null);
t('other merchant cannot change my order', (await as(M2, `update orders set status='confirmed' where id='${OID}' returning 1`)).rows?.length === 0);

// ---- order lifecycle ----
t('merchant confirms order and adds note', (await as(M1, `update orders set status='confirmed', internal_notes='called' where id='${OID}'`)).ok);
t('merchant cannot change totals', !(await as(M1, `update orders set total_dzd=1 where id='${OID}'`)).ok);
const o2 = await place(V1, 1, cust({ name: 'Sara K', phone: '0551111111' })); const OID2 = o2.rows[0].j.order_id;
t('cancel restores stock', (await as(M1, `update orders set status='cancelled' where id='${OID2}'`)).ok && (await q(`select stock from product_variants where id='${V1}'`))[0].stock === 1);
t('cancelled order is final', !(await as(M1, `update orders set status='confirmed' where id='${OID2}'`)).ok);
// ---- reviews (verified purchase only) ----
const item = (await q(`select id from order_items where order_id='${OID}'`))[0].id;
const rv = (ph='0661234567', r=5, ref=ord.reference) => anon(`select submit_review('${ref}','${ph}','${item}',${r},'Great shoes')`);
t('review blocked before delivery', !(await rv()).ok);
for (const s of ['preparing', 'shipped', 'delivered']) await as(M1, `update orders set status='${s}' where id='${OID}'`);
t('review blocked with wrong phone', !(await rv('0771234567')).ok);
t('verified review accepted after delivery', (await rv()).ok);
t('duplicate review blocked', !(await rv()).ok);
t('pending review hidden from visitors', (await anon(`select id from product_reviews`)).rows.length === 0);
const rid = (await q(`select id from product_reviews`))[0].id;
t('other merchant cannot moderate', (await as(M2, `update product_reviews set status='approved' where id='${rid}' returning 1`)).rows?.length === 0);
t('merchant approves review', (await as(M1, `update product_reviews set status='approved' where id='${rid}'`)).ok);
t('visitors see approved review', (await anon(`select id from product_reviews`)).rows.length === 1);
t('product rating aggregate updated', (await q(`select rating_avg::float a, rating_count c from products where id='${P1}'`))[0].a === 5);
t('visitor can report a review', (await anon(`select report_review('${rid}','spam spam')`)).ok && (await q(`select reported from product_reviews`))[0].reported === true);

// ---- staff & permissions ----
t('only owner can add staff', !(await as(M2, `select add_staff('${S1}','staff@x.dz','order_manager')`)).ok);
t('unknown user cannot be added', !(await as(M1, `select add_staff('${S1}','ghost@x.dz','viewer')`)).ok);
t('owner adds order manager', (await as(M1, `select add_staff('${S1}','staff@x.dz','order_manager')`)).ok);
t('staff sees store orders', (await as(ST, `select * from orders`)).rows.length === 2);
t('staff updates order status', (await as(ST, `update orders set internal_notes='staff note' where id='${OID}'`)).ok);
t('staff cannot create products', !(await as(ST, `insert into products(store_id,title,price_dzd) values ('${S1}','Nope',1)`)).ok);
t('staff cannot read coupons', (await as(ST, `select * from coupons`)).rows.length === 0);
t('staff cannot manage staff', !(await as(ST, `update staff_members set permissions='{products.manage}'`)).ok || (await q(`select permissions from staff_members`))[0].permissions.join() !== 'products.manage');
t('staff cannot see other store private data', (await as(ST, `select * from orders where store_id='${S2}'`)).rows.length === 0 && (await as(ST, `select * from customers where store_id='${S2}'`)).rows.length === 0);
t('staff actions audited', (await as(M1, `select * from audit_logs where entity='orders'`)).rows.length >= 3);
await as(M1, `update staff_members set is_active=false`);
t('deactivated staff loses access', (await as(ST, `select * from orders`)).rows.length === 0);

// ---- analytics ----
const rng = `now() - interval '1 day', now() + interval '1 day'`;
t('owner reads overview', (await as(M1, `select store_overview('${S1}', ${rng}) j`)).rows?.[0].j.orders_total === 2);
t('other merchant denied analytics', !(await as(M2, `select store_overview('${S1}', ${rng})`)).ok && !(await as(M2, `select * from sales_series('${S1}', ${rng}, 'day')`)).ok);
t('top products + wilaya series', (await as(M1, `select * from top_products('${S1}', ${rng})`)).rows.length === 1 && (await as(M1, `select * from revenue_by_wilaya('${S1}', ${rng})`)).rows[0].wilaya_code === 16);

// ---- domains ----
t('owner adds custom domain', (await as(M1, `insert into store_domains(store_id,domain) values ('${S1}','shop.alpha.dz')`)).ok);
t('owner cannot self-verify domain', !(await as(M1, `insert into store_domains(store_id,domain,verified_at) values ('${S1}','x.alpha.dz', now())`)).ok && !(await as(M1, `update store_domains set verified_at=now()`)).ok);
t('unverified domain does not resolve', (await anon(`select resolve_store('shop.alpha.dz') s`)).rows[0].s === null);
await db.exec(`update store_domains set verified_at=now() where domain='shop.alpha.dz'`);
t('verified domain resolves to its own store', (await anon(`select resolve_store('shop.alpha.dz') s`)).rows[0].s === 'alpha' && (await anon(`select resolve_store(null,'nope') s`)).rows[0].s === null && (await anon(`select resolve_store('other.example.com') s`)).rows[0].s === null);
t('domain of another store is invisible', (await as(M2, `select * from store_domains`)).rows.length === 0);

// ---- expiry ----
await db.exec(`update subscriptions set starts_at=now()-interval '400 days', expires_at=now()-interval '1 day' where store_id='${S1}'`);
t('expired state', (await as(M1, `select subscription_state('${S1}') s`)).rows[0].s === 'expired');
t('expired: store stays online on the free plan', (await anon(`select id from stores where slug='alpha'`)).rows.length === 1);
t('expired: only the first 3 products stay visible', (await anon(`select title from products where store_id='${S1}'`)).rows.map(r => r.title).join() === 'Sneakers');
t('expired: product beyond free limit cannot be ordered', !(await anon(`select quote_order('${S1}','[{"product_id":"${P4}","quantity":1}]'::jsonb,16,'home',null)`)).ok);
t('expired: cannot exceed the free product limit', !(await as(M1, `insert into products(store_id,title,price_dzd) values ('${S1}','Late',1)`)).ok);
t('expired: merchant still reads and edits own data', (await as(M1, `select * from orders`)).rows.length === 2 && (await as(M1, `select * from products`)).rows.length === 4 && (await as(M1, `update products set price_dzd=5000 where id='${P1}'`)).ok);
t('expired: data not deleted', (await q(`select count(*)::int c from products where store_id='${S1}'`))[0].c === 4);
t('expired: renewal payment allowed', (await as(M1, pay(500, 'ccp', 'REF-RENEW'))).ok);
const pid2 = (await q(`select id from subscription_payments where reference='REF-RENEW'`))[0].id;
t('admin approves renewal -> active again', (await as(AD, `select admin_review_payment('${pid2}', true)`)).ok && (await q(`select subscription_state('${S1}') s`))[0].s === 'active');
t('renewal restores visibility of all products', (await anon(`select title from products where store_id='${S1}'`)).rows.length === 2);
t('admin suspends store', (await as(AD, `select admin_set_store_status('${S1}','suspended','abuse')`)).ok && (await anon(`select id from stores where slug='alpha'`)).rows.length === 0);
t('payment approval does not reactivate suspended store', (await q(`select status from stores where id='${S1}'`))[0].status === 'suspended');
t('admin reactivates store', (await as(AD, `select admin_set_store_status('${S1}','active')`)).ok && (await anon(`select id from stores where slug='alpha'`)).rows.length === 1);
t('admin rejects a store', (await as(AD, `select admin_set_store_status('${S2}','rejected','incomplete')`)).ok);
t('merchant suspension hides the storefront', (await as(AD, `select admin_set_merchant_suspended('${M1}', true)`)).ok && (await anon(`select id from stores where slug='alpha'`)).rows.length === 0);
await as(AD, `select admin_set_merchant_suspended('${M1}', false)`);

// ---- platform admin ----
t('admin overview works', (await as(AD, `select admin_overview() j`)).rows?.[0].j.stores === 2);
t('merchant cannot call admin overview', !(await as(M1, `select admin_overview()`)).ok);
t('admin extends subscription with audit', (await as(AD, `select admin_extend_subscription('${S1}', 30, 'gift')`)).ok && (await as(AD, `select * from audit_logs where action='subscription.extend'`)).rows.length === 1);
t('merchant cannot read audit of other store', (await as(M2, `select * from audit_logs where store_id='${S1}'`)).rows.length === 0);
t('platform price is public', (await anon(`select value from platform_settings where key='subscription_price_dzd'`)).rows[0].value === 500 || (await anon(`select value from platform_settings where key='subscription_price_dzd'`)).rows[0].value === '500');
t('merchant cannot edit platform settings', (await as(M1, `update platform_settings set value='1' where key='subscription_price_dzd' returning 1`)).rows?.length === 0);
// ---- security: least privilege and tenant isolation ----
const noRls = await q(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity`);
t('RLS is enabled on every public table', noRls.length === 0);
const priv = ['orders','order_items','customers','coupons','coupon_usages','inventory_movements','store_domains','subscription_payments','subscriptions','staff_members','audit_logs'];
t('isolation: other merchant sees no unapproved reviews', (await as(M2, `select count(*)::int c from product_reviews where store_id='${S1}' and status <> 'approved'`)).rows[0].c === 0);
for (const tb of priv) {
  const other = await as(M2, `select count(*)::int c from ${tb} where store_id='${S1}'`);
  t(`isolation: other merchant sees 0 rows of ${tb}`, other.ok && other.rows[0].c === 0);
}
for (const tb of ['orders','customers','coupons','subscription_payments','subscriptions','staff_members','audit_logs','store_domains','notifications','profiles','merchants','super_admins','inventory_movements']) {
  const r = await anon(`select count(*)::int c from ${tb}`); t(`anonymous cannot read ${tb}`, !r.ok);
}
t('anonymous cannot call admin or merchant RPCs', !(await anon(`select admin_overview()`)).ok && !(await anon(`select add_staff('${S1}','x@x.dz','viewer')`)).ok && !(await anon(`select adjust_stock('${P1}',null,5,'x')`)).ok && !(await anon(`select request_store('X','xxx')`)).ok);
t('anonymous cannot write anything', !(await anon(`insert into products(store_id,title,price_dzd) values ('${S1}','x',1)`)).ok && !(await anon(`update products set price_dzd=0`)).ok && !(await anon(`delete from products`)).ok);
t('helpers cannot be used to probe other users', (await as(M2, `select has_perm('${S1}','orders.view','${M1}') r`)).rows[0].r === false && (await as(M2, `select is_super_admin('${AD}') r`)).rows[0].r === false && (await as(M2, `select is_store_owner('${S1}','${M1}') r`)).rows[0].r === false);
t('merchant cannot call admin functions', !(await as(M2, `select admin_set_store_status('${S1}','suspended')`)).ok && !(await as(M2, `select admin_extend_subscription('${S1}', 30, 'free please')`)).ok && !(await as(M2, `select admin_set_merchant_suspended('${M1}', true)`)).ok);
t('merchant cannot read another store subscription state', (await as(M2, `select subscription_state('${S1}') s`)).rows[0].s === null);
t('merchant cannot delete another store data', (await as(M2, `delete from products where store_id='${S1}' returning 1`)).rows?.length === 0 && (await as(M2, `delete from stores where id='${S1}' returning 1`)).rows?.length !== 1);
t('merchant cannot inject notifications', !(await as(M2, `insert into notifications(user_id,type,title) values ('${M1}','x','y')`)).ok);
t('merchant cannot read another user profile', (await as(M2, `select id from profiles where id='${M1}'`)).rows.length === 0);
t('no table is writable by anonymous role', (await q(`select count(*)::int c from information_schema.role_table_grants where grantee='anon' and table_schema='public' and privilege_type in ('INSERT','UPDATE','DELETE','TRUNCATE')`))[0].c === 0);
// ---- legacy upgrade: 'bank_transfer' -> 'rip' ----
await db.exec(`alter table platform_payment_methods drop constraint platform_payment_methods_method_check; alter table store_payment_methods drop constraint store_payment_methods_method_check; alter table subscription_payments drop constraint subscription_payments_method_check;
  update platform_payment_methods set method='bank_transfer' where method='rip'; update store_payment_methods set method='bank_transfer' where method='rip';
  alter table platform_payment_methods add constraint platform_payment_methods_method_check check (method in ('baridimob','ccp','bank_transfer'));`);
await db.exec(fs.readFileSync(root + 'supabase/migrations/20261201000005_rip_payment_method.sql', 'utf8'));
t('legacy bank_transfer data is migrated to rip', (await q(`select count(*)::int c from platform_payment_methods where method='bank_transfer'`))[0].c === 0 && (await q(`select count(*)::int c from platform_payment_methods where method='rip'`))[0].c === 1 && (await q(`select count(*)::int c from store_payment_methods where method='bank_transfer'`))[0].c === 0);
t('rip is accepted and bank_transfer is rejected afterwards', (await q(`select count(*)::int c from pg_constraint where pg_get_constraintdef(oid) like '%rip%' and conrelid='platform_payment_methods'::regclass`))[0].c === 1);
console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED'); process.exit(fails ? 1 : 0);
