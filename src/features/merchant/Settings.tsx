import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Globe, RefreshCw, Trash2 } from 'lucide-react';
import { addDomain, removeDomain, savePaymentMethod, storeDomains, storePaymentMethods, updateStore, verifyDomain } from '@/services/api';
import { useMerchantStore } from '@/hooks/useMerchantStore';
import { useL } from '@/hooks/useL';
import { publicUrl, PHONE_RE } from '@/lib/format';
import { uploadImage } from '@/lib/upload';
import { ImagePicker, type PickedImage } from '@/components/common/ImagePicker';
import { PALETTES } from '@/lib/theme';
import { errText, toast } from '@/stores/toast';
import { useTitle } from '@/hooks/useTitle';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PM: Record<string, [string, string, string]> = { cod: ['الدفع عند الاستلام', 'Paiement à la livraison', 'Cash on delivery'], ccp: ['CCP / حوالة بريدية', 'CCP / mandat postal', 'CCP / postal transfer'], baridimob: ['بريدي موب', 'BaridiMob', 'BaridiMob'], rip: ['RIP', 'RIP', 'RIP'], other: ['طريقة أخرى', 'Autre', 'Other'] };
const PLATFORM_HOST = (import.meta.env.VITE_PLATFORM_HOST as string | undefined) ?? 'your-platform-domain.com';

export default function Settings() {
  const { l, ar, lang } = useL(); useTitle(l('الإعدادات', 'Réglages', 'Settings'));
  const { store, can, refetch } = useMerchantStore(); const qc = useQueryClient(); const sid = store!.id; const edit = can('settings.manage');
  const [f, setF] = useState({ name: '', description: '', primary_color: '#F28C28', contact_phone: '', whatsapp: '', contact_email: '', facebook: '', instagram: '', tiktok: '', seo_title: '', seo_description: '', policies: '', terms: '' });
  const [logo, setLogo] = useState<PickedImage[]>([]); const [banner, setBanner] = useState<PickedImage[]>([]); const [domain, setDomain] = useState('');
  useEffect(() => {
    const s = store; if (!s) return; const so = s.social ?? {};
    setF({ name: s.name, description: s.description ?? '', primary_color: s.primary_color, contact_phone: s.contact_phone ?? '', whatsapp: s.whatsapp ?? '', contact_email: s.contact_email ?? '', facebook: so.facebook ?? '', instagram: so.instagram ?? '', tiktok: so.tiktok ?? '', seo_title: s.seo_title ?? '', seo_description: s.seo_description ?? '', policies: s.policies ?? '', terms: s.terms ?? '' });
    setLogo(s.logo_path ? [{ key: 'l', url: publicUrl('store-assets', s.logo_path), path: s.logo_path }] : []); setBanner(s.banner_path ? [{ key: 'b', url: publicUrl('store-assets', s.banner_path), path: s.banner_path }] : []);
  }, [store]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => {
      if (f.name.trim().length < 2) throw new Error(l('اسم المتجر قصير', 'Nom trop court', 'Name too short'));
      for (const p of [f.contact_phone, f.whatsapp]) if (p && !PHONE_RE.test(p.replace(/\s/g, ''))) throw new Error(l('رقم هاتف غير صالح', 'Téléphone invalide', 'Invalid phone'));
      const v: Record<string, unknown> = { name: f.name.trim(), description: f.description.trim() || null, primary_color: f.primary_color, contact_phone: f.contact_phone.replace(/\s/g, '') || null, whatsapp: f.whatsapp.replace(/\s/g, '') || null, contact_email: f.contact_email.trim() || null,
        social: Object.fromEntries(Object.entries({ facebook: f.facebook, instagram: f.instagram, tiktok: f.tiktok }).filter(([, x]) => x.trim())), seo_title: f.seo_title.trim() || null, seo_description: f.seo_description.trim() || null, policies: f.policies.trim() || null, terms: f.terms.trim() || null };
      if (logo[0]?.file) v.logo_path = await uploadImage('store-assets', sid, logo[0].file); else if (!logo.length) v.logo_path = null;
      if (banner[0]?.file) v.banner_path = await uploadImage('store-assets', sid, banner[0].file); else if (!banner.length) v.banner_path = null;
      await updateStore(sid, v);
    }, onSuccess: () => { toast.ok(l('تم الحفظ', 'Enregistré', 'Saved')); refetch(); }, onError: (e) => toast.err(errText(e, l)),
  });
  const pm = useQuery({ queryKey: ['spm', sid], queryFn: () => storePaymentMethods(sid) }); const doms = useQuery({ queryKey: ['domains', sid], queryFn: () => storeDomains(sid) });
  const savePm = useMutation({ mutationFn: (m: any) => savePaymentMethod({ ...m, store_id: sid }), onSuccess: () => void qc.invalidateQueries({ queryKey: ['spm'] }), onError: (e) => toast.err(errText(e, l)) });
  const addD = useMutation({ mutationFn: () => addDomain(sid, domain), onSuccess: () => { setDomain(''); void qc.invalidateQueries({ queryKey: ['domains'] }); }, onError: (e) => toast.err(errText(e, l)) });
  const delD = useMutation({ mutationFn: (id: string) => removeDomain(id), onSuccess: () => void qc.invalidateQueries({ queryKey: ['domains'] }) });
  const ver = useMutation({ mutationFn: (id: string) => verifyDomain(id), onSuccess: (r) => { void qc.invalidateQueries({ queryKey: ['domains'] }); if (r.verified) toast.ok(l('تم التحقق من النطاق', 'Domaine vérifié', 'Domain verified')); else toast.err(r.error ?? l('لم يتم العثور على سجل DNS بعد', 'Enregistrement DNS introuvable', 'DNS record not found yet')); }, onError: (e) => toast.err((e as Error).message) });
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }} className="card animate-fade-up space-y-3 p-5"><h1 className="text-xl font-bold">{l('إعدادات المتجر', 'Paramètres de la boutique', 'Store settings')}</h1>
        <p className="text-sm text-muted" dir="ltr">/store/{store!.slug}</p>
        <div className="grid gap-3 md:grid-cols-2"><div><p className="mb-1 text-sm">{l('الشعار', 'Logo', 'Logo')}</p><ImagePicker images={logo} onChange={setLogo} single /></div><div><p className="mb-1 text-sm">{l('الغلاف', 'Bannière', 'Banner')}</p><ImagePicker images={banner} onChange={setBanner} single /></div></div>
        <input className="input" value={f.name} onChange={set('name')} placeholder={l('اسم المتجر', 'Nom', 'Name')} aria-label="name" disabled={!edit} />
        <textarea className="input" value={f.description} onChange={set('description')} placeholder={l('وصف المتجر', 'Description', 'Description')} aria-label="description" disabled={!edit} />
        <div className="space-y-2"><p className="text-sm font-semibold">{l('لون متجرك (يراه زبائنك)', 'Couleur de votre boutique (vue par vos clients)', 'Your store color (seen by customers)')}</p><div className="flex flex-wrap items-center gap-2">{PALETTES.map((p) => <button type="button" key={p.id} disabled={!edit} aria-label={p.id} aria-pressed={f.primary_color.toLowerCase() === p.hex.toLowerCase()} onClick={() => setF((s) => ({ ...s, primary_color: p.hex }))} className={`h-10 w-10 rounded-full transition hover:scale-110 active:scale-90 ${f.primary_color.toLowerCase() === p.hex.toLowerCase() ? 'scale-110 ring-4 ring-black/20' : ''}`} style={{ background: p.hex }} />)}<input type="color" value={f.primary_color} onChange={set('primary_color')} disabled={!edit} aria-label="custom color" className="h-10 w-12 cursor-pointer rounded-full" /></div></div>
        <div className="grid gap-3 md:grid-cols-3"><input className="input" dir="ltr" value={f.contact_phone} onChange={set('contact_phone')} placeholder={l('الهاتف', 'Téléphone', 'Phone')} aria-label="phone" disabled={!edit} /><input className="input" dir="ltr" value={f.whatsapp} onChange={set('whatsapp')} placeholder="WhatsApp" aria-label="whatsapp" disabled={!edit} /><input className="input" dir="ltr" type="email" value={f.contact_email} onChange={set('contact_email')} placeholder="Email (public)" aria-label="contact email" disabled={!edit} /></div>
        <div className="grid gap-3 md:grid-cols-3">{(['facebook', 'instagram', 'tiktok'] as const).map((k) => <input key={k} className="input" dir="ltr" value={f[k]} onChange={set(k)} placeholder={`${k} URL`} aria-label={k} disabled={!edit} />)}</div>
        <input className="input" value={f.seo_title} onChange={set('seo_title')} placeholder={l('عنوان SEO', 'Titre SEO', 'SEO title')} aria-label="seo title" disabled={!edit} /><textarea className="input" value={f.seo_description} onChange={set('seo_description')} placeholder={l('وصف SEO', 'Description SEO', 'SEO description')} aria-label="seo description" disabled={!edit} />
        <textarea className="input min-h-24" value={f.policies} onChange={set('policies')} placeholder={l('سياسة الإرجاع والتوصيل', 'Politique de retour et livraison', 'Return & delivery policy')} aria-label="policies" disabled={!edit} /><textarea className="input min-h-24" value={f.terms} onChange={set('terms')} placeholder={l('الشروط والأحكام', 'Conditions générales', 'Terms & conditions')} aria-label="terms" disabled={!edit} />
        {edit && <button className="btn-accent" disabled={save.isPending}>{l('حفظ', 'Enregistrer', 'Save')}</button>}</form>
      <section className="card animate-fade-up space-y-3 p-5"><h2 className="font-bold">{l('طرق الدفع (الزبون يدفع لك مباشرة)', 'Moyens de paiement (le client vous paie directement)', 'Payment methods (customers pay you directly)')}</h2>
        {pm.data?.map((m: any) => (
          <details key={m.method} className="rounded-xl border p-3 dark:border-slate-600" open={m.is_active}><summary className="flex cursor-pointer items-center justify-between font-semibold">{PM[m.method]?.[ar ? 0 : lang === 'en' ? 2 : 1]}<label className="flex items-center gap-2 text-sm font-normal" onClick={(e) => e.stopPropagation()}><input type="checkbox" disabled={!edit} checked={m.is_active} onChange={(e) => savePm.mutate({ ...m, is_active: e.target.checked })} />{l('مفعّل', 'Actif', 'Active')}</label></summary>
            <div className="mt-2 space-y-2">{m.method !== 'cod' && <><input className="input" defaultValue={m.account_holder ?? ''} disabled={!edit} placeholder={l('صاحب الحساب', 'Titulaire', 'Holder')} aria-label="holder" onBlur={(e) => e.target.value !== (m.account_holder ?? '') && savePm.mutate({ ...m, account_holder: e.target.value || null })} /><input className="input" dir="ltr" defaultValue={m.account_number ?? ''} disabled={!edit} placeholder={l('رقم الحساب / RIP', 'N° de compte / RIP', 'Account / RIP')} aria-label="number" onBlur={(e) => e.target.value !== (m.account_number ?? '') && savePm.mutate({ ...m, account_number: e.target.value || null })} /></>}
              <textarea className="input" defaultValue={m.instructions ?? ''} disabled={!edit} placeholder={l('تعليمات وشروط الدفع', 'Instructions et conditions', 'Instructions & conditions')} aria-label="instructions" onBlur={(e) => e.target.value !== (m.instructions ?? '') && savePm.mutate({ ...m, instructions: e.target.value || null })} /></div></details>))}</section>
      <section className="card animate-fade-up space-y-3 p-5"><h2 className="flex items-center gap-2 font-bold"><Globe size={18} aria-hidden />{l('نطاق خاص', 'Domaine personnalisé', 'Custom domain')}</h2>
        {edit && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (domain.trim()) addD.mutate(); }}><input className="input" dir="ltr" value={domain} onChange={(e) => setDomain(e.target.value.toLowerCase())} placeholder="shop.example.dz" aria-label="domain" /><button className="btn-accent text-sm" disabled={addD.isPending}>{l('إضافة', 'Ajouter', 'Add')}</button></form>}
        {doms.data?.map((d: any) => (
          <div key={d.id} className="space-y-1 rounded-xl border p-3 text-sm dark:border-slate-600"><div className="flex items-center justify-between"><b dir="ltr">{d.domain}</b><span className={d.verified_at ? 'text-emerald-600' : 'text-amber-600'}>{d.verified_at ? l('✓ موثّق', '✓ Vérifié', '✓ Verified') : l('بانتظار التحقق', 'En attente', 'Pending')}</span></div>
            {!d.verified_at && <div className="space-y-1 text-xs"><p>{l('أضف سجلات DNS التالية عند مزوّد النطاق ثم اضغط تحقق:', 'Ajoutez ces enregistrements DNS puis cliquez Vérifier :', 'Add these DNS records, then click Verify:')}</p>
              <p dir="ltr" className="rounded bg-surface p-2 font-mono dark:bg-slate-700">CNAME  {d.domain} → {PLATFORM_HOST}<br />TXT  _sahel-verify.{d.domain} → {d.verification_token}</p>{d.last_check_error && <p className="text-red-600">{d.last_check_error}</p>}</div>}
            {edit && <div className="flex gap-2">{!d.verified_at && <button className="btn-ghost px-2 py-1 text-xs" disabled={ver.isPending} onClick={() => ver.mutate(d.id)}><RefreshCw size={14} />{l('تحقق', 'Vérifier', 'Verify')}</button>}<button aria-label="remove" className="btn-ghost px-2 py-1 text-xs text-red-600" onClick={() => { if (confirm(l('حذف النطاق؟', 'Supprimer ?', 'Remove?'))) delD.mutate(d.id); }}><Trash2 size={14} /></button></div>}</div>))}</section>
    </div>
  );
}
