# Testing
- `npm run typecheck` (app + service worker), `npm run lint`, `npm test` (14 unit tests: env, formats, WhatsApp/phone, cart, image validation, error mapping, RTL/LTR).
- `npm run test:db`: database behaviour in PGlite (stubbed auth/storage): registration → store → free limit → manual payment → approval → catalogue/variants → delivery → coupons → guest checkout → stock → order lifecycle → verified reviews → staff → analytics → domains → expiry → suspension → audit → security lockdown.
- `npm run test:e2e`: Playwright smoke tests (needs `npx playwright install`).
Not covered: real Supabase, real browsers/phones, Excel round-trips in a browser, DNS verification.
