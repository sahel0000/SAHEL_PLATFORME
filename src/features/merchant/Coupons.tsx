import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { categories, couponPerformance, coupons, deleteCoupon, merchantProducts, saveCoupon } from '@/services/api';
import { useMerchantStore } from '@/hooks/useMerchantStore';
import { useL } from '@/hooks/useL';
import { fmtDate } from '@/lib/format';
import { errText, toast } from '@/stores/toast';
import { useTitle } from '@/hooks/useTitle';

/* eslint-disable @typescript-eslint/no-explicit-any */
const blank = { id: '', code: '', type: 'percent', value: '', starts: '', expires: '', limit: '', min: '', products: [] as string[], cats: [] as string[], active: true };

export default function Coupons() {
  const { l, lang } = useL(); useTitle(l('الكوبونات', 'Coupons', 'Coupons'));
  const { store, can } = useMerchantStore(); const qc = useQueryClient(); const sid = store!.id; const edit = can('coupons.manage');
  const list = useQuery({ queryKey: ['coupons', sid], queryFn: () => coupons(sid) });
  const prods = useQuery({ queryKey: ['mproducts', sid], queryFn: () => merchantProducts(sid) });
  const cats = useQuery({ queryKey: ['mcats', sid], queryFn: () => categories(sid) });
  const perf = useQuery({ queryKey: ['coupon-perf', sid], queryFn: () => couponPerformance(sid, new Date(Date.now() - 365 * 86400000).toISOString(), new Date().toISOString()) });
  const [f, setF] = useState(blank); const [err, setErr] = useState('');
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['coupons'] }); void qc.invalidateQueries({ queryKey: ['coupon-perf'] }); };
  const save = useMutation({
    mutationFn: () => saveCoupon({ ...(f.id ? { id: f.id } : {}), store_id: sid, code: f.code.trim().toUpperCase(), type: f.type, value: f.type === 'free_delivery' ? 0 : Number(f.value), starts_at: f.starts ? new Date(f.starts).toISOString() : null, expires_at: f.expires ? new Date(`${f.expires}T23:59:59`).toISOString() : null, usage_limit: f.limit ? Number(f.limit) : null, min_order_dzd: f.min ? Number(f.min) : 0, product_ids: f.products, category_ids: f.cats, is_active: f.active }),
    onSuccess: () => { setF(blank); setErr(''); refresh(); toast.ok(l('تم الحفظ', 'Enregistré', 'Saved')); }, onError: (e) => setErr(errText(e, l)),
  });
  const del = useMutation({ mutationFn: (id: string) => deleteCoupon(id), onSuccess: refresh, onError: (e) => toast.err(errText(e, l)) });
  const toggleIn = (k: 'products' | 'cats', id: string) => setF((s) => ({ ...s, [k]: s[k].includes(id) ? s[k].filter((x) => x !== id) : [...s[k], id] }));
  const submit = () => {
    if (!/^[A-Z0-9_-]{3,30}$/.test(f.code.trim().toUpperCase())) return setErr(l('الكود: 3-30 حرفًا لاتينيًا/أرقام', 'Code : 3-30 lettres/chiffres', 'Code: 3-30 letters/digits'));
    if (f.type !== 'free_delivery' && !(Number(f.value) > 0)) return setErr(l('أدخل قيمة الخصم', 'Valeur requise', 'Value required'));
    if (f.type === 'percent' && Number(f.value) > 100) return setErr(l('النسبة ≤ 100', 'Pourcentage ≤ 100', 'Percent ≤ 100'));
    setErr(''); save.mutate();
  };
  const usage = (code: string) => (perf.data as any[] | undefined)?.find((p) => p.code === code);
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-bold">{l('الكوبونات والتخفيضات', 'Coupons & remises', 'Coupons & discounts')}</h1>
      {edit && (
        <div className="card grid animate-fade-up gap-3 p-4 md:grid-cols-4">
          <input className="input" dir="ltr" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="CODE10" aria-label="code" />
          <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} aria-label="type"><option value="percent">{l('نسبة %', 'Pourcentage %', 'Percent %')}</option><option value="fixed">{l('مبلغ ثابت', 'Montant fixe', 'Fixed amount')}</option><option value="free_delivery">{l('توصيل مجاني', 'Livraison offerte', 'Free delivery')}</option></select>
          {f.type !== 'free_delivery' && <input className="input" type="number" min={1} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} placeholder={l('القيمة', 'Valeur', 'Value')} aria-label="value" />}
          <input className="input" type="number" min={0} value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} placeholder={l('الحد الأدنى للطلب', 'Commande minimum', 'Minimum order')} aria-label="min" />
          <label className="text-xs">{l('البداية', 'Début', 'Start')}<input className="input" type="date" value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value })} /></label>
          <label className="text-xs">{l('الانتهاء', 'Expiration', 'Expires')}<input className="input" type="date" value={f.expires} onChange={(e) => setF({ ...f, expires: e.target.value })} /></label>
          <input className="input self-end" type="number" min={1} value={f.limit} onChange={(e) => setF({ ...f, limit: e.target.value })} placeholder={l('حد الاستعمال', "Limite d'usage", 'Usage limit')} aria-label="limit" />
          <label className="flex items-center gap-2 self-end text-sm"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} />{l('مفعّل', 'Actif', 'Active')}</label>
          <details className="md:col-span-4"><summary className="cursor-pointer text-sm font-semibold">{l('تقييد بمنتجات/فئات (اختياري)', 'Limiter à des produits/catégories (optionnel)', 'Restrict to products/categories (optional)')}</summary>
            <div className="mt-2 flex flex-wrap gap-1">{cats.data?.map((c) => <button type="button" key={c.id} onClick={() => toggleIn('cats', c.id)} className={`rounded-full px-3 py-1 text-xs ${f.cats.includes(c.id) ? 'bg-brand text-white' : 'bg-gray-100 dark:bg-slate-700'}`}>{c.name}</button>)}</div>
            <div className="mt-2 flex flex-wrap gap-1">{prods.data?.map((p) => <button type="button" key={p.id} onClick={() => toggleIn('products', p.id)} className={`rounded-full px-3 py-1 text-xs ${f.products.includes(p.id) ? 'bg-brand text-white' : 'bg-gray-100 dark:bg-slate-700'}`}>{p.title}</button>)}</div></details>
          {err && <p role="alert" className="text-sm text-red-600 md:col-span-4">{err}</p>}
          <div className="flex gap-2 md:col-span-4"><button className="btn-accent text-sm" onClick={submit} disabled={save.isPending}>{f.id ? l('تحديث', 'Mettre à jour', 'Update') : l('إنشاء كوبون', 'Créer le coupon', 'Create coupon')}</button>{f.id && <button className="btn-ghost text-sm" onClick={() => setF(blank)}>{l('إلغاء', 'Annuler', 'Cancel')}</button>}</div>
        </div>)}
      {list.data?.length === 0 && <p className="text-muted">{l('لا توجد كوبونات', 'Aucun coupon', 'No coupons')}</p>}
      <ul className="grid gap-3 md:grid-cols-2">{list.data?.map((c: any) => (
        <li key={c.id} className="card flex animate-fade-up items-center justify-between gap-2 p-3 text-sm"><div><b dir="ltr">{c.code}</b> <span className={c.is_active ? 'text-emerald-600' : 'text-muted'}>{c.is_active ? '●' : '○'}</span>
          <p>{c.type === 'percent' ? `${c.value}%` : c.type === 'fixed' ? `${c.value} DA` : l('توصيل مجاني', 'Livraison offerte', 'Free delivery')}{c.min_order_dzd > 0 && ` · min ${c.min_order_dzd}`}</p>
          <p className="text-xs text-muted">{c.used_count}{c.usage_limit ? `/${c.usage_limit}` : ''} {l('استعمال', 'utilisations', 'uses')}{usage(c.code) ? ` · -${usage(c.code).discount_total} DA` : ''}{c.expires_at && ` · ${fmtDate(c.expires_at, lang)}`}</p></div>
          {edit && <div className="flex gap-1"><button className="btn-ghost px-2 py-1 text-xs" onClick={() => setF({ id: c.id, code: c.code, type: c.type, value: String(c.value), starts: c.starts_at?.slice(0, 10) ?? '', expires: c.expires_at?.slice(0, 10) ?? '', limit: c.usage_limit ? String(c.usage_limit) : '', min: c.min_order_dzd ? String(c.min_order_dzd) : '', products: c.product_ids, cats: c.category_ids, active: c.is_active })}>{l('تعديل', 'Modifier', 'Edit')}</button>
            <button className="btn-ghost px-2 py-1 text-xs text-red-600" aria-label="delete" onClick={() => { if (confirm(l('حذف الكوبون؟', 'Supprimer ?', 'Delete?'))) del.mutate(c.id); }}><Trash2 size={14} /></button></div>}</li>))}</ul>
    </section>
  );
}
