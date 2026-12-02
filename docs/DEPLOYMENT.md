# Deployment (Vercel + Supabase)
1. Push the repo, import it in Vercel. Build `npm run build`, output `dist`. `vercel.json` provides the SPA fallback.
2. Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_PLATFORM_HOST` (your platform hostnames, comma-separated, e.g. `sahel.dz,www.sahel.dz`). Redeploy after changing them.
3. **Custom domains:** any hostname that is *not* in `VITE_PLATFORM_HOST` is treated as a merchant domain and resolved through `resolve_store(host)` (verified domains only).
   - The merchant adds the domain in Settings and creates the DNS records shown (a CNAME to your platform host + a TXT `_sahel-verify.<domain>`), then clicks Verify (Edge Function `verify-domain`).
   - **You must also add each verified domain to your Vercel project** (Vercel → Domains) so Vercel serves and issues HTTPS for it. This is manual today; automating it needs a Vercel API token in a server-side function (not included).
4. Supabase → Auth URL configuration: Site URL = platform domain.
Nothing is deployed by this repository.
