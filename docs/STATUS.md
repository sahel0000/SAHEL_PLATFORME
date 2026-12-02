# Status (honest)
## Built
- DB: schema, RLS, least-privilege hardening, checkout/subscription/analytics functions, storage policies, seed (69 wilayas).
- Platform: landing, auth (e-mail + password, no e-mail flows), Super Admin (overview, merchants, stores, payments review, subscriptions, reported reviews, settings, audit).
- Merchant: onboarding, overview + charts, products (+variants, images, duplicate, stock), orders (filters, status, notes, invoice/label print, Excel export), delivery (69 wilayas, Excel import/export, free-delivery threshold), coupons, reviews moderation, staff + permissions + activity log, plan & payment, store settings, payment methods, custom domains, notifications.
- Storefront: home, search/categories, product (variants, colour-linked images, reviews, WhatsApp, share, related), cart, guest checkout with server-side pricing, confirmation with reference, order tracking, verified reviews, policies.
- Design (v2): Sahel "S" logo everywhere (header, auth, icons, favicon), 6 color themes switchable with one click (re-colors the whole app, remembered per device), redesigned buttons/cards/inputs, animated hero, count-up numbers, confetti on store creation, glass mobile nav, sticky buy/checkout bars on phones, 16px inputs (no iOS zoom).
- After creating a store the merchant gets a celebration screen with the **store link** and the **dashboard link** (copy / share / WhatsApp / QR), plus a 3-step setup checklist on the dashboard.
- Payment method "bank transfer" is now **RIP** (migration 5 upgrades existing databases).
- PWA (installable, update prompt, offline shell), dark mode, animations (reduced-motion aware), AR/FR/EN.
## Verified here
typecheck, lint, 14 unit tests, production build, 165 database checks (PGlite).
- The new visual design could not be viewed in a browser here (no browser available); it is built from tested components but needs your eyes on a phone.
## NOT verified
- Never run against a real Supabase project or in a browser/phone; UI flows are type-checked only. Playwright specs exist but were not run.
- `verify-domain` Edge Function and automatic Vercel domain attachment are not exercised/implemented (domains must also be added in Vercel).
- Password recovery by e-mail was removed by design (no e-mail flows); lost passwords must be reset from the Supabase dashboard.
- Communes ship empty (checkout falls back to a free-text commune).
- Page copy is trilingual inline in components (not in i18n JSON); English falls back to French where omitted.
- Admin has no UI for communes/announcement display yet.
