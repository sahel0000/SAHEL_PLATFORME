import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Crown } from 'lucide-react';
import { useAuth } from '@/stores/auth';
import { platformPayMethods, platformSettings, signedProof, storePayments, storeSubscriptions, submitSubPayment, merchantProducts } from '@/services/api';
import { useMerchantStore, FREE_LIMIT } from '@/hooks/useMerchantStore';
import { useL } from '@/hooks/useL';
import { uploadImage } from '@/lib/upload';
import { fmtDate } from '@/lib/format';
import { ImagePicker, type PickedImage } from '@/components/common/ImagePicker';
import { errText, toast } from '@/stores/toast';
import { useTitle } from '@/hooks/useTitle';

/* eslint-disable @typescript-eslint/no-explicit-any */
const NAMES: Record<string, [string, string, string]> = { baridimob: ['بريدي موب', 'BaridiMob', 'BaridiMob'], ccp: ['CCP', 'CCP', 'CCP'], rip: ['RIP', 'RIP', 'RIP'] };

export default function Plan() {
  const { l, ar, lang } = useL(); useTitle(l('الاشتراك', 'Abonnement', 'Plan'));
  const uid = useAuth((s) => s.session!.user.id); const qc = useQueryClient(); const { store, plan } = useMerchantStore(); const sid = store!.id;
  const settings = useQuery({ queryKey: ['platform-settings'], queryFn: platformSettings }); const methods = useQuery({ queryKey: ['pplatform-methods'], queryFn: platformPayMethods });
  const pays = useQuery({ queryKey: ['store-pays', sid], queryFn: () => storePayments(sid) }); const subs = useQuery({ queryKey: ['store-subs', sid], queryFn: () => storeSubscriptions(sid) }); const prods = useQuery({ queryKey: ['mproducts', sid], queryFn: () => merchantProducts(sid) });
  const [method, setMethod] = useState(''); const [ref, setRef] = useState(''); const [proof, setProof] = useState<PickedImage[]>([]); const [err, setErr] = useState('');
  const price = Number(settings.data?.subscription_price_dzd ?? 500); const days = Number(settings.data?.subscription_days ?? 30);
  const active = (methods.data ?? []).filter((m: any) => m.is_active); const chosen = active.find((m: any) => m.method === method); const pending = pays.data?.some((p: any) => p.status === 'pending');
  const cur = subs.data?.find((s: any) => new Date(s.starts_at) <= new Date() && new Date(s.expires_at) > new Date());
  const m = useMutation({
    mutationFn: async () => { const path = await uploadImage('payment-proofs', uid, proof[0]!.file!); await submitSubPayment({ store_id: sid, submitted_by: uid, amount_dzd: price, method, reference: ref.trim(), proof_path: path }); },
    onSuccess: () => { toast.ok(l('تم إرسال الطلب وهو قيد المراجعة', 'Demande envoyée, en attente de validation', 'Request sent, pending review')); setRef(''); setProof([]); void qc.invalidateQueries({ queryKey: ['store-pays'] }); }, onError: (e) => setErr(errText(e, l)),
  });
  const submit = () => { setErr(''); if (!method) return setErr(l('اختر طريقة الدفع', 'Choisissez un moyen', 'Choose a method')); if (ref.trim().length < 3) return setErr(l('أدخل رقم المرجع', 'Référence requise', 'Reference required')); if (!proof[0]?.file) return setErr(l('أرفق إثبات الدفع', 'Joignez la preuve', 'Attach the proof')); m.mutate(); };
  const stLbl = (s: string) => (s === 'approved' ? l('مقبول', 'Approuvé', 'Approved') : s === 'rejected' ? l('مرفوض', 'Rejeté', 'Rejected') : l('قيد المراجعة', 'En attente', 'Pending'));
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <section className="card animate-fade-up space-y-2 p-5"><h1 className="flex items-center gap-2 text-xl font-bold"><Crown className="text-brand" aria-hidden />{l('خطتك', 'Votre formule', 'Your plan')}</h1>
        <div className="grid gap-3 md:grid-cols-2">
          <div className={`rounded-2xl border-2 p-4 ${plan !== 'active' ? 'border-brand' : 'border-transparent bg-gray-50 dark:bg-slate-700'}`}><b>{l('مجاني', 'Gratuit', 'Free')}</b><p className="text-2xl font-extrabold">0 {l('د.ج', 'DA', 'DZD')}</p><p className="text-sm text-muted">{l(`حتى ${FREE_LIMIT} منتجات`, `Jusqu'à ${FREE_LIMIT} produits`, `Up to ${FREE_LIMIT} products`)} · {prods.data?.length ?? 0}/{FREE_LIMIT}</p></div>
          <div className={`rounded-2xl border-2 p-4 ${plan === 'active' ? 'border-brand' : 'border-transparent bg-gray-50 dark:bg-slate-700'}`}><b>{l('احترافي', 'Pro', 'Pro')}</b><p className="text-2xl font-extrabold">{price} {l('د.ج', 'DA', 'DZD')}<span className="text-sm font-normal"> / {days} {l('يومًا', 'jours', 'days')}</span></p><p className="text-sm text-muted">{l('منتجات غير محدودة', 'Produits illimités', 'Unlimited products')}</p></div></div>
        {plan === 'active' && cur ? <p className="flex items-center gap-2 text-emerald-600"><CheckCircle2 size={18} aria-hidden />{l('الاشتراك فعّال حتى', 'Actif jusqu\'au', 'Active until')} {fmtDate(cur.expires_at, lang)}</p>
          : <p className="text-sm text-muted">{plan === 'expired' ? l('انتهى اشتراكك: المتجر في الخطة المجانية والمنتجات بعد الثالث مخفية (غير محذوفة). جدّد لإظهارها.', "Abonnement expiré : plan gratuit, produits au-delà du 3e masqués (non supprimés). Renouvelez pour les réafficher.", 'Plan expired: free plan, products beyond the 3rd are hidden (not deleted). Renew to show them again.') : l('ادفع لتفعيل منتجات غير محدودة. التفعيل بعد موافقة الإدارة.', 'Payez pour des produits illimités. Activation après validation par l\'administration.', 'Pay for unlimited products. Activation after admin approval.')}</p>}</section>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="card animate-fade-up space-y-3 p-5" noValidate>
        <h2 className="font-bold">{l('طلب دفع الاشتراك', 'Demande de paiement', 'Payment request')} — {price} {l('د.ج', 'DA', 'DZD')}</h2>
        {active.length === 0 && <p className="rounded-xl bg-brand-light p-3 text-sm text-ink">{l('لم تفعّل الإدارة طرق الدفع بعد.', "L'administration n'a pas encore activé de moyen de paiement.", 'The administrator has not enabled payment methods yet.')}</p>}
        <div className="flex flex-wrap gap-2">{active.map((x: any) => <button type="button" key={x.method} aria-pressed={method === x.method} onClick={() => setMethod(x.method)} className={`btn text-sm ${method === x.method ? 'bg-brand text-white' : 'bg-white shadow-card dark:bg-slate-700'}`}>{NAMES[x.method]?.[ar ? 0 : lang === 'en' ? 2 : 1]}</button>)}</div>
        {chosen && <div className="animate-scale-in space-y-1 rounded-xl bg-surface p-3 text-sm dark:bg-slate-700">{chosen.account_holder && <p>{l('صاحب الحساب', 'Titulaire', 'Holder')}: <b>{chosen.account_holder}</b></p>}{chosen.account_number && <p dir="ltr" className="text-start">{l('الرقم', 'Numéro', 'Number')}: <b>{chosen.account_number}</b></p>}<p className="whitespace-pre-line">{ar ? chosen.instructions_ar : lang === 'en' ? chosen.instructions_en : chosen.instructions_fr}</p></div>}
        <input className="input" value={ref} onChange={(e) => setRef(e.target.value)} placeholder={l('رقم مرجع العملية', 'Référence de la transaction', 'Transaction reference')} aria-label="reference" />
        <ImagePicker images={proof} onChange={setProof} single />
        {pending && <p className="text-sm text-muted">{l('لديك طلب قيد المراجعة بالفعل.', 'Une demande est déjà en attente.', 'You already have a pending request.')}</p>}
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
        <button className="btn-accent" disabled={m.isPending || active.length === 0 || pending}>{l('إرسال', 'Envoyer', 'Submit')}</button></form>
      <section className="card p-5"><h2 className="mb-2 font-bold">{l('سجل المدفوعات', 'Historique', 'Payment history')}</h2>
        {pays.data?.length === 0 && <p className="text-sm text-muted">{l('لا توجد مدفوعات', 'Aucun paiement', 'No payments')}</p>}
        <ul className="divide-y text-sm dark:divide-slate-700">{pays.data?.map((p: any) => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span>{fmtDate(p.submitted_at, lang)} · {p.amount_dzd} DA · <span dir="ltr">{p.reference}</span></span><span className="flex gap-2"><b>{stLbl(p.status)}</b>{p.rejection_reason && <span className="text-red-600">({p.rejection_reason})</span>}<button className="underline" onClick={() => void signedProof(p.proof_path).then((u) => u && window.open(u, '_blank', 'noopener'))}>{l('الإثبات', 'Preuve', 'Proof')}</button></span></li>)}</ul>
        <h3 className="mb-1 mt-4 font-semibold">{l('فترات الاشتراك', "Périodes d'abonnement", 'Subscription periods')}</h3>
        <ul className="divide-y text-sm dark:divide-slate-700">{subs.data?.map((s: any) => <li key={s.id} className="py-1.5">{fmtDate(s.starts_at, lang)} → {fmtDate(s.expires_at, lang)} {s.status === 'suspended' && `(${l('موقوف', 'suspendu', 'suspended')})`}</li>)}</ul></section>
    </div>
  );
}
