# Supabase setup

1. Create a project at supabase.com.
2. **Disable e-mail confirmation (required — Sahel never sends or needs e-mail):** Authentication → Providers → Email → turn **off** "Confirm email". Leave magic links / OTP unused. Merchants sign in with e-mail + password only.
3. Apply the SQL in order (CLI `supabase db push`, or paste into the SQL editor):
   1. `supabase/migrations/20261130000001_schema.sql`
   2. `supabase/migrations/20261130000002_security.sql` (helpers, triggers, RLS, storage buckets/policies)
   3. `supabase/migrations/20261130000003_functions.sql` (store creation, checkout, subscriptions, analytics)
   4. `supabase/migrations/20261130000004_hardening.sql` (least-privilege grants)
   5. `supabase/migrations/20261201000005_rip_payment_method.sql` (renames bank transfer → RIP; no-op on fresh installs)
   6. `supabase/seed.sql` (69 wilayas; communes are added later by the Super Admin — none are invented)
4. Authentication → URL configuration: set Site URL to your platform domain.
5. Project Settings → API: copy the Project URL and the **publishable (anon)** key into `.env` / Vercel. Never use the secret/service-role key in the frontend.
6. **First Super Admin** (SQL editor only, so nobody can self-promote): register normally in the app, then run
   `insert into super_admins(user_id) select id from auth.users where email = 'you@example.com';`
7. Sign in → `/admin` → Settings: enter your real BaridiMob / CCP / bank details and tick **Active** (nothing is pre-filled). The 500 DZD price, 30-day duration and 3-product free limit are editable there.
8. Edge Function for custom domains: `supabase functions deploy verify-domain` (uses the project's injected keys; the service-role key never leaves Supabase).
9. Daily housekeeping (optional, pg_cron or a scheduled Edge Function): `select process_expirations();` sends expiry reminders and notices.
10. Realtime is enabled for `notifications` and `orders`.

## Staff accounts
`add_staff` links an **existing** Sahel account (by e-mail) to a store with a role. The staff member registers normally first.
