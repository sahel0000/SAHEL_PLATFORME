// Supabase Edge Function (Deno): verifies custom-domain ownership through a DNS TXT record.
// The caller's JWT is used for the ownership check (RLS), the service role only writes verified_at.
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'content-type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const auth = req.headers.get('Authorization'); if (!auth) return json({ error: 'unauthorized' }, 401);
  const { domain_id } = await req.json().catch(() => ({})); if (!domain_id) return json({ error: 'domain_id required' }, 400);
  const url = Deno.env.get('SUPABASE_URL')!;
  const asUser = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: dom } = await asUser.from('store_domains').select('id, domain, verification_token, store_id').eq('id', domain_id).maybeSingle();   // RLS: only owners/admins of the store see it
  if (!dom) return json({ error: 'not_found' }, 404);
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  let verified = false; let error: string | null = null;
  try {
    const records = await Deno.resolveDns(`_sahel-verify.${dom.domain}`, 'TXT');
    verified = records.flat().some((t) => t.trim() === dom.verification_token);
    if (!verified) error = 'TXT record found but token does not match';
  } catch { error = 'TXT record not found yet (DNS can take a while to propagate)'; }
  await admin.from('store_domains').update({ last_check_at: new Date().toISOString(), last_check_error: error, ...(verified ? { verified_at: new Date().toISOString() } : {}) }).eq('id', dom.id);
  return json({ verified, error });
});
