# Security model — tenant isolation is enforced in PostgreSQL

**Goal: no merchant, staff member or visitor can read or change another merchant's data.** The frontend is never trusted.

## Layers
1. **Row Level Security on every table** (a test fails the build if any `public` table lacks RLS).
2. **Least privilege** (`…0004_hardening.sql`): `anon` has SELECT only on storefront data (and only public columns of `stores`/reviews); no function can be executed unless explicitly granted; `truncate/references/trigger` are revoked from signed-in users; extensions live in a separate schema.
3. **Ownership helpers answer only for the caller** (`is_store_owner`, `has_perm`, `is_member`, `is_super_admin` ignore any user id other than `auth.uid()`), so they cannot be used to probe other accounts.
4. **Column-level grants**: merchants cannot change `status`, `slug`, `owner_id`, `rating_*`, `used_count`, order totals, stock (stock goes through `adjust_stock`/orders), subscription rows or payment status.
5. **Cross-tenant integrity triggers**: a variant/image/product can only reference parents of the same store.
6. **Money paths are server-side**: prices, delivery cost, coupons, stock and totals are computed inside `place_order` (guests never send prices). Subscriptions are created only by `admin_review_payment`.
7. **Guests**: orders by anonymous visitors only through `place_order`; tracking and reviews need the order reference **and** the phone number.
8. **Storage**: uploads restricted by bucket, MIME type (JPEG/PNG/WebP), size and tenant folder; payment proofs are private (owner + Super Admin, signed URLs).
9. **Audit logs** for staff/merchant changes and every Super Admin action.
10. No e-mail flows: no confirmation, no resend, no magic links, no OTP.

## Verified
`npm run test:db` runs the three migrations + hardening in PGlite and checks 160+ rules: cross-tenant reads/writes on every private table, anonymous lockout, RPC privileges, helper probing, free-plan limit, expiry, coupon/stock/checkout rules, staff permissions, domains, audit.
**Limits:** PGlite is not Supabase (auth/storage are stubbed), so re-run the checks on your project. Rate limiting for guest checkout/uploads must be configured at Supabase/Vercel level; anonymous review-photo upload is size/type-limited but not rate-limited.
