import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, MessageCircle, Package, Star } from 'lucide-react';
import { communesOf, placeOrder, quote, shopDelivery, shopDeliverySettings, shopPaymentMethods, shopStoreSettings, submitReview, trackOrder, wilayas as fetchWilayas } from '@/services/api';
import { useCart, useStore } from './StoreShell';
import { useL } from '@/hooks/useL';
import { formatDZD, PHONE_RE, waLink } from '@/lib/format';
import { uploadImage } from '@/lib/upload';
import { errText, toast } from '@/stores/toast';

/* eslint-disable @typescript-eslint/no-explicit-any */
const PM: Record<string, [string, string, string]> = { cod: ['الدفع عند الاستلام', 'Paiement à la livraison', 'Cash on delivery'], ccp: ['CCP / حوالة بريدية', 'CCP / mandat postal', 'CCP / postal transfer'], baridimob: ['بريدي موب', 'BaridiMob', 'BaridiMob'], rip: ['RIP', 'RIP', 'RIP'], other: ['أخرى', 'Autre', 'Other'] };

export function CheckoutPage() {
  const { store, base } = useStore(); const { l, ar, lang } = useL(); const nav = useNavigate(); const { lines, clear } = useCart();
  const wl = useQuery({ queryKey: ['wilayas'], queryFn: fetchWilayas, staleTime: 86_400_000 });
  const dw = useQuery({ queryKey: ['shop-dw', store.id], queryFn: () => shopDelivery(store.id) }); const ds = useQuery({ queryKey: ['shop-ds', store.id], queryFn: () => shopDeliverySettings(store.id) });
  const ss = useQuery({ queryKey: ['shop-ss', store.id], queryFn: () => shopStoreSettings(store.id) }); const pm = useQuery({ queryKey: ['shop-pm', store.id], queryFn: () => shopPaymentMethods(store.id) });
  const [f, setF] = useState({ name: '', phone: '', wilaya: '', commune: '', address: '', delivery: 'home', payment: '', coupon: '' }); const [applied, setApplied] = useState(''); const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));
  const communes = useQuery({ queryKey: ['communes', f.wilaya], queryFn: () => communesOf(Number(f.wilaya)), enabled: !!f.wilaya });
  const row = dw.data?.find((r: any) => String(r.wilaya_code) === f.wilaya);
  const homeOk = !!ds.data?.home_enabled && row?.home_price != null; const officeOk = !!ds.data?.office_enabled && row?.office_price != null;
  useEffect(() => { if (row) { if (f.delivery === 'home' && !homeOk && officeOk) setF((s) => ({ ...s, delivery: 'office' })); if (f.delivery === 'office' && !officeOk && homeOk) setF((s) => ({ ...s, delivery: 'home' })); } }, [row, homeOk, officeOk, f.delivery]);
  useEffect(() => { if (pm.data?.length && !f.payment) setF((s) => ({ ...s, payment: pm.data![0].method })); }, [pm.data, f.payment]);
  const items = lines.map((x) => ({ product_id: x.productId, variant_id: x.variantId, quantity: x.qty }));
  const qt = useQuery({ queryKey: ['quote', store.id, JSON.stringify(items), f.wilaya, f.delivery, applied], queryFn: () => quote(store.id, items, Number(f.wilaya), f.delivery, applied || null), enabled: !!f.wilaya && lines.length > 0 && (f.delivery === 'home' ? homeOk : officeOk), retry: false });
  const apply = async () => { setErr(''); if (!f.wilaya) return toast.info(l('اختر الولاية أولًا', 'Choisissez la wilaya d\'abord', 'Pick a wilaya first')); try { await quote(store.id, items, Number(f.wilaya), f.delivery, f.coupon.trim()); setApplied(f.coupon.trim()); toast.ok(l('تم تطبيق الكوبون', 'Coupon appliqué', 'Coupon applied')); } catch (e) { setApplied(''); toast.err(errText(e, l)); } };
  const m = useMutation({ mutationFn: () => placeOrder(store.id, items, { name: f.name, phone: f.phone, wilaya: Number(f.wilaya), commune: f.commune, address: f.address }, f.delivery, f.payment, applied || null),
    onSuccess: (r) => { const info = { ...r, phone: f.phone.replace(/\s/g, ''), payment: f.payment }; try { sessionStorage.setItem(`sahel.order.${store.id}`, JSON.stringify(info)); } catch { /* storage unavailable */ } clear(); nav(`${base}/order-success`, { state: info, replace: true }); }, onError: (e) => setErr(errText(e, l)) });
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (f.name.trim().length < 2) return setErr(l('أدخل اسمك', 'Nom requis', 'Name required')); if (!PHONE_RE.test(f.phone.replace(/\s/g, ''))) return setErr(l('رقم هاتف غير صالح', 'Téléphone invalide', 'Invalid phone'));
    if (!f.wilaya || f.commune.trim().length < 2 || f.address.trim().length < 5) return setErr(l('أكمل العنوان (الولاية، البلدية، العنوان)', 'Complétez l\'adresse', 'Complete the address')); if (!f.payment) return setErr(l('اختر طريقة الدفع', 'Choisissez le paiement', 'Choose a payment method'));
    m.mutate();
  };
  if (lines.length === 0) return <div className="py-16 text-center"><p className="mb-3 text-muted">{l('السلة فارغة', 'Panier vide', 'Cart is empty')}</p><Link to={base} className="btn-store">{l('تسوق', 'Boutique', 'Shop')}</Link></div>;
  const q = qt.data;
  return (
    <form onSubmit={submit} className="mx-auto grid max-w-4xl gap-5 pb-28 md:grid-cols-[1fr_320px] md:pb-0" noValidate>
      <div className="card animate-fade-up space-y-3 p-5"><h1 className="text-xl font-bold">{l('معلومات التوصيل', 'Informations de livraison', 'Delivery details')}</h1>
        <p className="text-xs text-muted">{l('لا حاجة لحساب أو بريد إلكتروني.', 'Aucun compte ni e-mail requis.', 'No account or email needed.')}</p>
        <input className="input" autoComplete="name" value={f.name} onChange={set('name')} placeholder={l('الاسم الكامل', 'Nom complet', 'Full name')} aria-label="name" />
        <input className="input" dir="ltr" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set('phone')} placeholder="0550 00 00 00" aria-label="phone" />
        <div className="grid gap-3 md:grid-cols-2"><select className="input" value={f.wilaya} onChange={(e) => setF({ ...f, wilaya: e.target.value, commune: '' })} aria-label="wilaya"><option value="">{l('الولاية', 'Wilaya', 'Wilaya')}</option>{dw.data?.map((r: any) => { const w = wl.data?.find((x) => x.code === r.wilaya_code); return <option key={r.wilaya_code} value={r.wilaya_code}>{r.wilaya_code} — {w ? (ar ? w.name_ar : w.name_fr) : ''}</option>; })}</select>
          {communes.data?.length ? <select className="input" value={f.commune} onChange={set('commune')} aria-label="commune"><option value="">{l('البلدية', 'Commune', 'Commune')}</option>{communes.data.map((c: any) => <option key={c.id} value={ar ? c.name_ar : c.name_fr}>{ar ? c.name_ar : c.name_fr}</option>)}</select> : <input className="input" value={f.commune} onChange={set('commune')} placeholder={l('البلدية', 'Commune', 'Commune')} aria-label="commune" />}</div>
        {dw.data?.length === 0 && <p className="rounded-xl bg-brand-light p-3 text-sm text-ink">{l('لم يحدد التاجر أسعار التوصيل بعد.', "Le marchand n'a pas encore configuré la livraison.", 'The merchant has not set delivery rates yet.')}</p>}
        <textarea className="input" value={f.address} onChange={set('address')} placeholder={l('العنوان الكامل', 'Adresse complète', 'Full address')} aria-label="address" />
        {row && <div className="flex gap-2">{(['home', 'office'] as const).map((t) => { const ok = t === 'home' ? homeOk : officeOk; return <button type="button" key={t} disabled={!ok} aria-pressed={f.delivery === t} onClick={() => setF({ ...f, delivery: t })} className={`flex-1 rounded-xl border-2 p-3 text-sm transition disabled:opacity-40 ${f.delivery === t ? 'text-white' : 'bg-white dark:bg-slate-800'}`} style={f.delivery === t ? { background: 'var(--sc)', borderColor: 'var(--sc)' } : undefined}>{t === 'home' ? l('للمنزل', 'À domicile', 'Home') : l('للمكتب', 'Bureau', 'Office')}<br /><b>{ok ? formatDZD(t === 'home' ? row.home_price : row.office_price, lang) : '—'}</b>{row.eta_days_min != null && <span className="block text-xs">{row.eta_days_min}-{row.eta_days_max ?? row.eta_days_min} {l('أيام', 'jours', 'days')}</span>}</button>; })}</div>}
        {ss.data?.delivery_conditions && <p className="text-xs text-muted">{ss.data.delivery_conditions}</p>}
        <h2 className="pt-2 font-bold">{l('طريقة الدفع (تدفع للتاجر مباشرة)', 'Paiement (directement au marchand)', 'Payment (paid directly to the merchant)')}</h2>
        {pm.data?.length === 0 && <p className="rounded-xl bg-brand-light p-3 text-sm text-ink">{l('لم يفعّل التاجر طرق دفع بعد.', 'Aucun moyen de paiement activé.', 'No payment method enabled yet.')}</p>}
        <div className="space-y-2">{pm.data?.map((x: any) => <label key={x.method} className={`block cursor-pointer rounded-xl border-2 p-3 text-sm transition ${f.payment === x.method ? '' : 'border-transparent bg-gray-50 dark:bg-slate-700'}`} style={f.payment === x.method ? { borderColor: 'var(--sc)' } : undefined}><input type="radio" name="pay" className="me-2" checked={f.payment === x.method} onChange={() => setF({ ...f, payment: x.method })} /><b>{x.label || PM[x.method]?.[ar ? 0 : lang === 'en' ? 2 : 1]}</b>{f.payment === x.method && x.method !== 'cod' && <span className="mt-1 block text-xs text-muted">{x.account_holder} {x.account_number && <span dir="ltr">{x.account_number}</span>}<br />{x.instructions}</span>}</label>)}</div>
      </div>
      <aside className="card animate-fade-up space-y-3 self-start p-5" style={{ animationDelay: '80ms' }}><h2 className="font-bold">{l('ملخص الطلب', 'Récapitulatif', 'Summary')}</h2>
        <div className="flex gap-1"><input className="input" dir="ltr" value={f.coupon} onChange={(e) => setF({ ...f, coupon: e.target.value.toUpperCase() })} placeholder={l('كود الخصم', 'Code promo', 'Promo code')} aria-label="coupon" /><button type="button" className="btn-ghost text-sm" onClick={() => void apply()}>{l('تطبيق', 'OK', 'Apply')}</button></div>
        {applied && <p className="text-xs text-emerald-600">✓ {applied}</p>}
        {qt.isError && <p role="alert" className="text-sm text-red-600">{errText(qt.error, l)}</p>}
        {q ? <dl className="space-y-1 text-sm"><div className="flex justify-between"><dt>{l('المجموع الفرعي', 'Sous-total', 'Subtotal')}</dt><dd>{formatDZD(q.subtotal_dzd, lang)}</dd></div><div className="flex justify-between"><dt>{l('التوصيل', 'Livraison', 'Delivery')}</dt><dd>{q.delivery_price_dzd === 0 ? l('مجاني', 'Offerte', 'Free') : formatDZD(q.delivery_price_dzd, lang)}</dd></div>{q.discount_dzd > 0 && <div className="flex justify-between text-emerald-600"><dt>{l('خصم', 'Remise', 'Discount')}</dt><dd>-{formatDZD(q.discount_dzd, lang)}</dd></div>}<div className="flex justify-between border-t pt-2 text-lg font-extrabold dark:border-slate-600"><dt>{l('الإجمالي', 'Total', 'Total')}</dt><dd style={{ color: 'var(--sc)' }}>{formatDZD(q.total_dzd, lang)}</dd></div></dl> : <p className="text-sm text-muted">{l('اختر الولاية لحساب التوصيل', 'Choisissez la wilaya pour calculer la livraison', 'Pick a wilaya to calculate delivery')}</p>}
        {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
        <button className="btn-store hidden w-full md:flex" disabled={m.isPending || !q}>{m.isPending ? '…' : l('تأكيد الطلب', 'Confirmer la commande', 'Place order')}</button></aside>
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 bg-white/95 p-3 shadow-[0_-8px_30px_rgba(0,0,0,.12)] backdrop-blur md:hidden dark:bg-slate-900/95" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + .75rem)' }}>
        <div className="flex-1"><p className="text-xs text-muted">{l('الإجمالي', 'Total', 'Total')}</p><p className="text-lg font-black" style={{ color: 'var(--sc)' }}>{q ? formatDZD(q.total_dzd, lang) : '—'}</p></div>
        <button className="btn-store flex-[2] py-3 text-lg" disabled={m.isPending || !q}>{m.isPending ? '…' : l('تأكيد الطلب', 'Confirmer', 'Place order')}</button></div>
    </form>
  );
}

export function OrderSuccess() {
  const { store, base } = useStore(); const { l, lang } = useL(); const loc = useLocation();
  const o = (loc.state as any) ?? (() => { try { return JSON.parse(sessionStorage.getItem(`sahel.order.${store.id}`) ?? 'null'); } catch { return null; } })();
  const pm = useQuery({ queryKey: ['shop-pm', store.id], queryFn: () => shopPaymentMethods(store.id) });
  if (!o) return <div className="py-16 text-center"><Link to={base} className="btn-store">{l('العودة للمتجر', 'Retour à la boutique', 'Back to store')}</Link></div>;
  const method = pm.data?.find((x: any) => x.method === o.payment);
  return (
    <div className="mx-auto max-w-lg space-y-4 text-center"><div className="card animate-scale-in space-y-3 p-8"><CheckCircle2 className="mx-auto text-emerald-500" size={64} /><h1 className="text-2xl font-extrabold">{l('تم استلام طلبك!', 'Commande reçue !', 'Order received!')}</h1>
      <p className="text-muted">{l('رقم المرجع (احتفظ به لتتبع الطلب)', 'Référence (gardez-la pour suivre la commande)', 'Reference (keep it to track your order)')}</p><p className="select-all rounded-xl bg-surface py-3 text-3xl font-black tracking-widest dark:bg-slate-700" dir="ltr">{o.reference}</p>
      <p>#{o.order_number} · <b>{formatDZD(o.total_dzd, lang)}</b></p>
      {method && method.method !== 'cod' && <div className="rounded-xl bg-brand-light p-3 text-start text-sm text-ink"><b>{l('أكمل الدفع للتاجر:', 'Finalisez le paiement au marchand :', 'Complete payment to the merchant:')}</b><br />{method.account_holder} <span dir="ltr">{method.account_number}</span><br />{method.instructions}</div>}
      {method?.method === 'cod' && <p className="text-sm">{l('ادفع عند الاستلام.', 'Payez à la livraison.', 'Pay on delivery.')}</p>}
      <div className="flex flex-wrap justify-center gap-2">{store.whatsapp && <a className="btn bg-[#25D366] text-white" href={waLink(store.whatsapp, `${l('طلب', 'Commande', 'Order')} #${o.order_number} — ${o.reference}`)} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />WhatsApp</a>}<Link to={`${base}/track`} className="btn-ghost">{l('تتبع الطلب', 'Suivre', 'Track')}</Link><Link to={base} className="btn-store">{l('متابعة التسوق', 'Continuer', 'Continue shopping')}</Link></div></div></div>
  );
}

const STEPS = ['new', 'confirmed', 'preparing', 'shipped', 'delivered'];
const SL: Record<string, [string, string, string]> = { new: ['جديد', 'Nouveau', 'New'], confirmed: ['مؤكد', 'Confirmé', 'Confirmed'], preparing: ['قيد التحضير', 'En préparation', 'Preparing'], shipped: ['تم الشحن', 'Expédié', 'Shipped'], delivered: ['تم التسليم', 'Livré', 'Delivered'], cancelled: ['ملغى', 'Annulé', 'Cancelled'], returned: ['مرتجع', 'Retourné', 'Returned'] };

export function TrackPage() {
  const { l } = useL(); const [ref, setRef] = useState(''); const [phone, setPhone] = useState(''); const [data, setData] = useState<any>(null); const [searched, setSearched] = useState(false); const [busy, setBusy] = useState(false);
  const go = async (e: FormEvent) => { e.preventDefault(); setBusy(true); try { setData(await trackOrder(ref, phone.replace(/\s/g, ''))); } catch { setData(null); } setSearched(true); setBusy(false); };
  return (
    <div className="mx-auto max-w-lg space-y-4"><form onSubmit={(e) => void go(e)} className="card animate-fade-up space-y-3 p-5"><h1 className="text-xl font-bold">{l('تتبع طلبك', 'Suivre ma commande', 'Track my order')}</h1>
      <input className="input" dir="ltr" value={ref} onChange={(e) => setRef(e.target.value.toUpperCase())} placeholder={l('رقم المرجع', 'Référence', 'Reference')} aria-label="reference" /><input className="input" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={l('هاتف الطلب', 'Téléphone de la commande', 'Order phone')} aria-label="phone" />
      <button className="btn-store w-full" disabled={busy || !ref || !phone}>{l('بحث', 'Rechercher', 'Search')}</button></form>
      {searched && !data && <p role="alert" className="text-center text-red-600">{l('لم نجد طلبًا بهذه البيانات', 'Aucune commande trouvée', 'No order found')}</p>}
      {data && <div className="card animate-scale-in space-y-4 p-5"><p className="font-bold">#{data.order_number}</p>
        {['cancelled', 'returned'].includes(data.status) ? <p className="font-semibold text-red-600">{l(...SL[data.status]!)}</p> : <ol className="flex justify-between text-center text-xs">{STEPS.map((s, i) => { const on = STEPS.indexOf(data.status) >= i; return <li key={s} className="flex-1"><span className={`mx-auto mb-1 grid h-8 w-8 place-items-center rounded-full text-white transition ${on ? '' : 'bg-gray-300 dark:bg-slate-600'}`} style={on ? { background: 'var(--sc)' } : undefined}>{on ? '✓' : i + 1}</span>{l(...SL[s]!)}</li>; })}</ol>}
        {data.status === 'delivered' && <div className="space-y-3"><h2 className="flex items-center gap-2 font-bold"><Package size={18} />{l('قيّم مشترياتك', 'Évaluez vos achats', 'Review your items')}</h2>{data.items.filter((i: any) => i.product_id).map((i: any) => <ReviewForm key={i.id} item={i} reference={ref} phone={phone.replace(/\s/g, '')} />)}</div>}</div>}
    </div>
  );
}

function ReviewForm({ item, reference, phone }: { item: any; reference: string; phone: string }) {
  const { l } = useL(); const [rating, setRating] = useState(5); const [comment, setComment] = useState(''); const [photo, setPhoto] = useState<File | null>(null); const [done, setDone] = useState(item.reviewed); const [err, setErr] = useState('');
  const m = useMutation({ mutationFn: async () => { const path = photo ? await uploadImage('review-photos', crypto.randomUUID(), photo) : null; await submitReview(reference, phone, item.id, rating, comment, path); }, onSuccess: () => { setDone(true); toast.ok(l('شكرًا! سيظهر تقييمك بعد موافقة التاجر', 'Merci ! Votre avis sera publié après validation', 'Thanks! Your review shows after the merchant approves it')); }, onError: (e) => setErr(errText(e, l)) });
  if (done) return <p className="rounded-xl bg-surface p-3 text-sm dark:bg-slate-700">✓ {item.title}</p>;
  return (
    <div className="space-y-2 rounded-xl border p-3 text-sm dark:border-slate-600"><b>{item.title}</b>
      <div className="flex gap-1" role="radiogroup" aria-label="rating">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-label={`${n}`} onClick={() => setRating(n)} className="transition hover:scale-125"><Star size={22} className={n <= rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'} /></button>)}</div>
      <textarea className="input" value={comment} onChange={(e) => setComment(e.target.value)} placeholder={l('تعليقك', 'Votre avis', 'Your comment')} aria-label="comment" /><input type="file" accept="image/jpeg,image/png,image/webp" aria-label="photo" onChange={(e) => { const f = e.target.files?.[0] ?? null; setPhoto(f && f.size <= 2 * 1024 * 1024 ? f : null); if (f && f.size > 2 * 1024 * 1024) toast.err(l('الصورة أكبر من 2 ميغابايت', 'Image > 2 Mo', 'Image > 2 MB')); }} />
      {err && <p role="alert" className="text-red-600">{err}</p>}<button className="btn-store text-sm" disabled={m.isPending} onClick={() => m.mutate()}>{l('إرسال التقييم', 'Envoyer', 'Submit review')}</button></div>
  );
}

export function PoliciesPage() {
  const { store } = useStore(); const { l } = useL();
  return <div className="card mx-auto max-w-2xl animate-fade-up space-y-4 p-6">{store.policies && <section><h1 className="mb-2 text-xl font-bold">{l('السياسات', 'Politiques', 'Policies')}</h1><p className="whitespace-pre-line">{store.policies}</p></section>}{store.terms && <section><h2 className="mb-2 text-xl font-bold">{l('الشروط والأحكام', 'Conditions générales', 'Terms & conditions')}</h2><p className="whitespace-pre-line">{store.terms}</p></section>}</div>;
}
