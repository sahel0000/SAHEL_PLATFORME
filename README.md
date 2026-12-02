# Sahel — multi-store e-commerce SaaS for Algeria
Every merchant gets an independent store (`/store/<slug>` or a verified custom domain), a dashboard, products with variants, orders, per-wilaya delivery, coupons, reviews and staff. **Free plan: 3 products. Pro: 500 DZD / 30 days** (manual payment, approved by the Super Admin). Customers pay merchants directly; no customer e-mail or account is needed, and the platform sends no e-mail at all.
React 18 · TypeScript · Vite · Tailwind · Supabase (Postgres RLS, Storage, Edge Functions) · PWA · Arabic (RTL) / French / English · light & dark mode.

```bash
npm install
cp .env.example .env     # VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY (publishable key only), VITE_PLATFORM_HOST
npm run dev
npm run typecheck && npm run lint && npm test && npm run test:db && npm run build
```
Existing database? Also run `supabase/migrations/20261201000005_rip_payment_method.sql`.
Docs: `docs/SUPABASE_SETUP.md` (start here — includes turning **off** "Confirm email"), `SECURITY.md`, `SUBSCRIPTION_SYSTEM.md`, `DEPLOYMENT.md`, `DATABASE.md`, `TESTING.md`, `STATUS.md`.
