/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as A from '@/services/api';
import { useL } from '@/hooks/useL';
import { fmtDateTime } from '@/lib/format';
import { errText, toast } from '@/stores/toast';

const useRefresh = () => { const qc = useQueryClient(); return () => void qc.invalidateQueries(); };
const onErr = (l: (a: string, f: string, e?: string) => string) => (e: unknown) => toast.err(errText(e, l));
function Table({ head, children }: { head: string[]; children: ReactNode }) { return <div className="card overflow-x-auto"><table className="w-full text-sm"><thead className="bg-brand-light text-ink"><tr>{head.map((h) => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead><tbody className="divide-y dark:divide-slate-700">{children}</tbody></table></div>; }

export function Overview() {
  const { l } = useL(); const q = useQuery({ queryKey: ['a-ov'], queryFn: A.adminOverview }); const o = q.data;
  const cards: [[string, string, string], unknown][] = [[['التجار', 'Commerçants', 'Merchants'], o?.merchants], [['المتاجر', 'Boutiques', 'Stores'], o?.stores], [['متاجر نشطة', 'Boutiques actives', 'Active stores'], o?.active_stores], [['اشتراكات مدفوعة نشطة', 'Abonnements payants actifs', 'Active paid plans'], o?.active_subscriptions], [['اشتراكات منتهية', 'Abonnements expirés', 'Expired plans'], o?.expired_subscriptions], [['دفعات معلقة', 'Paiements en attente', 'Pending payments'], o?.pending_payments], [['إيرادات الاشتراكات (د.ج)', 'Revenus abonnements (DA)', 'Subscription revenue (DZD)'], o?.revenue_dzd], [['تسجيلات جديدة (30 يومًا)', 'Inscriptions (30 j)', 'New sign-ups (30d)'], o?.new_registrations_30d]];
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{cards.map(([k, v], i) => <div key={k[1]} className="card animate-fade-up p-4" style={{ animationDelay: `${i * 40}ms` }}><p className="text-2xl font-extrabold text-brand-dark">{v == null ? '…' : String(v)}</p><p className="text-sm text-muted">{l(...k)}</p></div>)}</div>;
}

export function Merchants() {
  const { l, lang } = useL(); const refresh = useRefresh(); const [q, setQ] = useState('');
  const profiles = useQuery({ queryKey: ['a-prof'], queryFn: A.adminProfiles }); const merchants = useQuery({ queryKey: ['a-merch'], queryFn: A.adminMerchants }); const stores = useQuery({ queryKey: ['a-stores'], queryFn: A.adminStores });
  const sus = useMutation({ mutationFn: (v: { id: string; s: boolean }) => A.adminSuspendMerchant(v.id, v.s), onSuccess: refresh, onError: onErr(l) });
  const rows = (profiles.data ?? []).filter((p: any) => merchants.data?.some((m: any) => m.user_id === p.id) && (!q || `${p.full_name} ${p.phone}`.toLowerCase().includes(q.toLowerCase())));
  return <div className="space-y-3"><input className="input max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} placeholder={l('بحث', 'Rechercher', 'Search')} aria-label="search" />
    <Table head={[l('الاسم', 'Nom', 'Name'), l('الهاتف', 'Tél.', 'Phone'), l('المتاجر', 'Boutiques', 'Stores'), l('التسجيل', 'Inscrit', 'Joined'), l('الحالة', 'Statut', 'Status'), '']}>{rows.map((p: any) => { const m = merchants.data?.find((x: any) => x.user_id === p.id); return <tr key={p.id}><td className="p-2">{p.full_name}</td><td className="p-2" dir="ltr">{p.phone}</td><td className="p-2">{stores.data?.filter((s: any) => s.owner_id === p.id).map((s: any) => s.name).join(', ')}</td><td className="p-2">{fmtDateTime(p.created_at, lang)}</td><td className="p-2">{m?.is_suspended ? l('موقوف', 'Suspendu', 'Suspended') : l('نشط', 'Actif', 'Active')}</td>
      <td className="p-2"><button className="btn-ghost px-2 py-1 text-xs" onClick={() => { if (confirm(l('تأكيد؟', 'Confirmer ?', 'Confirm?'))) sus.mutate({ id: p.id, s: !m?.is_suspended }); }}>{m?.is_suspended ? l('إعادة التفعيل', 'Réactiver', 'Reactivate') : l('إيقاف', 'Suspendre', 'Suspend')}</button></td></tr>; })}</Table></div>;
}

export function Stores() {
  const { l, lang } = useL(); const refresh = useRefresh(); const stores = useQuery({ queryKey: ['a-stores'], queryFn: A.adminStores });
  const st = useMutation({ mutationFn: (v: { id: string; s: string; r: string | null }) => A.adminSetStoreStatus(v.id, v.s, v.r), onSuccess: refresh, onError: onErr(l) });
  const ext = useMutation({ mutationFn: (v: { id: string; d: number; n: string }) => A.adminExtend(v.id, v.d, v.n), onSuccess: () => { refresh(); toast.ok(l('تم التمديد', 'Prolongé', 'Extended')); }, onError: onErr(l) });
  return <Table head={[l('المتجر', 'Boutique', 'Store'), l('الرابط', 'Lien', 'URL'), l('الحالة', 'Statut', 'Status'), l('الإنشاء', 'Créée', 'Created'), '']}>{stores.data?.map((s: any) => (
    <tr key={s.id}><td className="p-2">{s.name}</td><td className="p-2"><a className="underline" href={`/store/${s.slug}`} target="_blank" rel="noopener noreferrer" dir="ltr">/store/{s.slug}</a></td><td className="p-2">{s.status}</td><td className="p-2">{fmtDateTime(s.created_at, lang)}</td>
      <td className="flex flex-wrap gap-1 p-2">{s.status === 'active' ? <button className="btn-ghost px-2 py-1 text-xs" onClick={() => { const r = prompt(l('سبب الإيقاف', 'Motif', 'Reason')); if (r) st.mutate({ id: s.id, s: 'suspended', r }); }}>{l('إيقاف', 'Suspendre', 'Suspend')}</button> : <button className="btn-ghost px-2 py-1 text-xs" onClick={() => st.mutate({ id: s.id, s: 'active', r: null })}>{l('تفعيل', 'Activer', 'Activate')}</button>}
        <button className="btn-ghost px-2 py-1 text-xs" onClick={() => { const d = Number(prompt(l('عدد الأيام؟', 'Combien de jours ?', 'How many days?'))); const n = d ? prompt(l('سبب التمديد', 'Motif', 'Reason')) : null; if (d && n) ext.mutate({ id: s.id, d, n }); }}>{l('تمديد', 'Prolonger', 'Extend')}</button></td></tr>))}</Table>;
}

export function Payments() {
  const { l, lang } = useL(); const refresh = useRefresh(); const [status, setStatus] = useState('pending');
  const q = useQuery({ queryKey: ['a-pay', status], queryFn: () => A.adminPayments(status) });
  const rev = useMutation({ mutationFn: (v: { id: string; ok: boolean; reason: string | null; note: string | null }) => A.adminReviewPayment(v.id, v.ok, v.reason, v.note), onSuccess: () => { refresh(); toast.ok('OK'); }, onError: onErr(l) });
  return <div className="space-y-3"><div className="flex gap-2">{['pending', 'approved', 'rejected'].map((s) => <button key={s} aria-pressed={status === s} onClick={() => setStatus(s)} className={`btn text-sm ${status === s ? 'bg-brand text-white' : 'bg-white shadow-card dark:bg-slate-800'}`}>{s}</button>)}</div>
    {q.data?.length === 0 && <p className="text-muted">{l('لا توجد دفعات', 'Aucun paiement', 'No payments')}</p>}
    <Table head={[l('التاريخ', 'Date', 'Date'), l('المتجر', 'Boutique', 'Store'), l('المبلغ', 'Montant', 'Amount'), l('الطريقة', 'Moyen', 'Method'), l('المرجع', 'Référence', 'Reference'), l('الإثبات', 'Preuve', 'Proof'), '']}>{q.data?.map((p: any) => (
      <tr key={p.id}><td className="p-2">{fmtDateTime(p.submitted_at, lang)}</td><td className="p-2">{p.stores?.name}</td><td className="p-2">{p.amount_dzd}</td><td className="p-2">{p.method}</td><td className="p-2" dir="ltr">{p.reference}</td><td className="p-2"><button className="underline" onClick={() => void A.signedProof(p.proof_path).then((u) => u && window.open(u, '_blank', 'noopener'))}>{l('عرض', 'Voir', 'View')}</button></td>
        <td className="space-x-1 p-2 rtl:space-x-reverse">{p.status === 'pending' ? <><button className="btn-primary px-2 py-1 text-xs" onClick={() => { const note = prompt(l('ملاحظة إدارية (اختياري)', 'Note admin (optionnel)', 'Admin note (optional)')); if (note !== null && confirm(l('الموافقة وتفعيل 30 يومًا؟', 'Approuver et activer 30 jours ?', 'Approve and activate 30 days?'))) rev.mutate({ id: p.id, ok: true, reason: null, note: note || null }); }}>{l('موافقة', 'Approuver', 'Approve')}</button>
          <button className="btn-ghost px-2 py-1 text-xs" onClick={() => { const r = prompt(l('سبب الرفض', 'Motif du rejet', 'Rejection reason')); if (r && r.trim().length >= 3) rev.mutate({ id: p.id, ok: false, reason: r.trim(), note: null }); }}>{l('رفض', 'Rejeter', 'Reject')}</button></> : (p.rejection_reason ?? p.admin_note)}</td></tr>))}</Table></div>;
}

export function Subscriptions() {
  const { l, lang } = useL(); const refresh = useRefresh(); const q = useQuery({ queryKey: ['a-subs'], queryFn: A.adminSubscriptions });
  const sus = useMutation({ mutationFn: (v: { id: string; s: boolean }) => A.adminSuspendSub(v.id, v.s), onSuccess: refresh, onError: onErr(l) });
  return <Table head={[l('المتجر', 'Boutique', 'Store'), l('من', 'Début', 'From'), l('إلى', 'Fin', 'To'), l('الحالة', 'État', 'State'), l('ملاحظة', 'Note', 'Note'), '']}>{q.data?.map((s: any) => { const live = new Date(s.starts_at) <= new Date() && new Date(s.expires_at) > new Date(); return <tr key={s.id}><td className="p-2">{s.stores?.name}</td><td className="p-2">{fmtDateTime(s.starts_at, lang)}</td><td className="p-2">{fmtDateTime(s.expires_at, lang)}</td><td className="p-2">{s.status === 'suspended' ? l('موقوف', 'Suspendu', 'Suspended') : live ? l('فعّال', 'Actif', 'Active') : new Date(s.expires_at) < new Date() ? l('منتهٍ', 'Expiré', 'Expired') : l('مستقبلي', 'À venir', 'Upcoming')}</td><td className="p-2">{s.note}</td>
    <td className="p-2"><button className="btn-ghost px-2 py-1 text-xs" onClick={() => sus.mutate({ id: s.store_id, s: s.status !== 'suspended' })}>{s.status === 'suspended' ? l('استئناف', 'Reprendre', 'Resume') : l('إيقاف', 'Suspendre', 'Suspend')}</button></td></tr>; })}</Table>;
}

export function ReportedReviews() {
  const { l } = useL(); const q = useQuery({ queryKey: ['a-rev'], queryFn: A.adminReportedReviews });
  return <div className="space-y-2">{q.data?.length === 0 && <p className="text-muted">{l('لا توجد بلاغات', 'Aucun signalement', 'No reports')}</p>}{q.data?.map((r: any) => <div key={r.id} className="card p-3 text-sm"><p>{'★'.repeat(r.rating)} {r.comment}</p><p className="text-red-600">{r.report_reason}</p><p className="text-xs text-muted">{r.status}</p></div>)}</div>;
}

export function PlatformSettings() {
  const { l } = useL(); const refresh = useRefresh(); const st = useQuery({ queryKey: ['a-set'], queryFn: A.adminAllSettings }); const pm = useQuery({ queryKey: ['pplatform-methods'], queryFn: A.platformPayMethods });
  const get = (k: string, d: string) => String(st.data?.find((s: any) => s.key === k)?.value ?? d);
  const save = useMutation({ mutationFn: (v: [string, unknown]) => A.adminSaveSetting(v[0], v[1]), onSuccess: () => { refresh(); toast.ok('OK'); }, onError: onErr(l) }); const savePm = useMutation({ mutationFn: (m: any) => A.adminSavePayMethod(m), onSuccess: refresh, onError: onErr(l) });
  const num = (k: string, label: string, d: string) => <label key={k} className="block space-y-1 text-sm"><span>{label}</span><input key={get(k, d)} className="input" type="number" min={1} defaultValue={get(k, d)} onBlur={(e) => { const n = Number(e.target.value); if (n > 0 && String(n) !== get(k, d)) save.mutate([k, n]); }} /></label>;
  return (
    <div className="space-y-4"><section className="card grid gap-3 p-4 md:grid-cols-3"><h2 className="font-bold md:col-span-3">{l('الاشتراك', 'Abonnement', 'Subscription')}</h2>{num('subscription_price_dzd', l('السعر (د.ج)', 'Prix (DA)', 'Price (DZD)'), '500')}{num('subscription_days', l('المدة (يوم)', 'Durée (jours)', 'Duration (days)'), '30')}{num('free_product_limit', l('منتجات مجانية', 'Produits gratuits', 'Free products'), '3')}</section>
      <section className="card space-y-2 p-4"><h2 className="font-bold">{l('إعلان المنصة', 'Annonce plateforme', 'Platform announcement')}</h2><input key={get('announcement', '')} className="input" defaultValue={get('announcement', '') === 'null' ? '' : get('announcement', '')} onBlur={(e) => save.mutate(['announcement', e.target.value || null])} aria-label="announcement" /></section>
      {pm.data?.map((m: any) => <section key={m.method} className="card space-y-2 p-4"><div className="flex items-center justify-between"><h2 className="font-bold">{m.method.toUpperCase()}</h2><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={m.is_active} onChange={(e) => savePm.mutate({ ...m, is_active: e.target.checked })} />{l('مفعّل', 'Actif', 'Active')}</label></div>
        <input className="input" defaultValue={m.account_holder ?? ''} placeholder={l('صاحب الحساب', 'Titulaire', 'Holder')} aria-label="holder" onBlur={(e) => savePm.mutate({ ...m, account_holder: e.target.value || null })} /><input className="input" dir="ltr" defaultValue={m.account_number ?? ''} placeholder={l('رقم الحساب / RIP', 'N° compte / RIP', 'Account / RIP')} aria-label="number" onBlur={(e) => savePm.mutate({ ...m, account_number: e.target.value || null })} />
        {(['ar', 'fr', 'en'] as const).map((k) => <textarea key={k} className="input" defaultValue={m[`instructions_${k}`] ?? ''} placeholder={`Instructions (${k})`} aria-label={`instructions ${k}`} onBlur={(e) => savePm.mutate({ ...m, [`instructions_${k}`]: e.target.value || null })} />)}</section>)}
      <p className="text-sm text-muted">{l('لم يُملأ أي رقم حساب تلقائيًا: أدخل بياناتك الحقيقية هنا.', 'Aucun compte n\'est pré-rempli : saisissez vos vraies coordonnées ici.', 'No account is pre-filled: enter your real details here.')}</p></div>
  );
}

export function Audit() {
  const { l, lang } = useL(); const q = useQuery({ queryKey: ['a-audit'], queryFn: A.adminAudit });
  return <Table head={[l('التاريخ', 'Date', 'Date'), l('العملية', 'Action', 'Action'), l('الكيان', 'Entité', 'Entity'), l('المتجر', 'Boutique', 'Store')]}>{q.data?.map((a: any) => <tr key={a.id}><td className="p-2">{fmtDateTime(a.created_at, lang)}</td><td className="p-2">{a.action}</td><td className="p-2">{a.entity}</td><td className="p-2">{a.stores?.name}</td></tr>)}</Table>;
}
