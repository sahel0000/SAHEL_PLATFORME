/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Upload } from 'lucide-react';
import { deliverySettings, deliveryWilayas, saveDeliveryRows, storeSettings, updateDeliverySettings, updateStoreSettings, wilayas as fetchWilayas } from '@/services/api';
import { useMerchantStore } from '@/hooks/useMerchantStore';
import { useL } from '@/hooks/useL';
import { downloadXlsx, readXlsx } from '@/lib/excel';
import { errText, toast } from '@/stores/toast';
import { useTitle } from '@/hooks/useTitle';

interface Row { wilaya_code: number; is_available: boolean; home_price: string; office_price: string; eta_days_min: string; eta_days_max: string }
const nn = (s: string) => (s.trim() === '' ? null : Math.max(0, Math.round(Number(s))));

export default function Delivery() {
  const { l, ar } = useL(); useTitle(l('التوصيل', 'Livraison', 'Delivery'));
  const { store, can } = useMerchantStore(); const qc = useQueryClient(); const sid = store!.id; const edit = can('delivery.manage'); const file = useRef<HTMLInputElement>(null);
  const wl = useQuery({ queryKey: ['wilayas'], queryFn: fetchWilayas, staleTime: 86_400_000 });
  const dw = useQuery({ queryKey: ['dw', sid], queryFn: () => deliveryWilayas(sid) });
  const ds = useQuery({ queryKey: ['dset', sid], queryFn: () => deliverySettings(sid) });
  const ss = useQuery({ queryKey: ['sset', sid], queryFn: () => storeSettings(sid) });
  const [rows, setRows] = useState<Row[]>([]); const [dirty, setDirty] = useState<Set<number>>(new Set());
  const [flags, setFlags] = useState({ home: true, office: true, threshold: '', conditions: '' });
  useEffect(() => { if (dw.data) { setRows(dw.data.map((r: any) => ({ wilaya_code: r.wilaya_code, is_available: r.is_available, home_price: r.home_price == null ? '' : String(r.home_price), office_price: r.office_price == null ? '' : String(r.office_price), eta_days_min: r.eta_days_min == null ? '' : String(r.eta_days_min), eta_days_max: r.eta_days_max == null ? '' : String(r.eta_days_max) }))); setDirty(new Set()); } }, [dw.data]);
  useEffect(() => { if (ds.data && ss.data) setFlags({ home: ds.data.home_enabled, office: ds.data.office_enabled, threshold: ss.data.free_delivery_threshold == null ? '' : String(ss.data.free_delivery_threshold), conditions: ss.data.delivery_conditions ?? '' }); }, [ds.data, ss.data]);
  const patch = (code: number, p: Partial<Row>) => { setRows((rs) => rs.map((r) => (r.wilaya_code === code ? { ...r, ...p } : r))); setDirty((d) => new Set(d).add(code)); };
  const toDb = (r: Row) => ({ store_id: sid, wilaya_code: r.wilaya_code, is_available: r.is_available, home_price: nn(r.home_price), office_price: nn(r.office_price), eta_days_min: nn(r.eta_days_min), eta_days_max: nn(r.eta_days_max) });
  const saveRows = useMutation({ mutationFn: async () => { const list = rows.filter((r) => dirty.has(r.wilaya_code)).map(toDb); for (const r of list) if (r.is_available && r.home_price == null && r.office_price == null) throw new Error(l('حدد سعر التوصيل للولايات المفعّلة', 'Renseignez un prix pour chaque wilaya activée', 'Set a price for every enabled wilaya')); await saveDeliveryRows(list); }, onSuccess: () => { toast.ok(l('تم الحفظ', 'Enregistré', 'Saved')); void qc.invalidateQueries({ queryKey: ['dw'] }); }, onError: (e) => toast.err(errText(e, l)) });
  const saveFlags = useMutation({ mutationFn: async () => { await updateDeliverySettings(sid, { home_enabled: flags.home, office_enabled: flags.office }); await updateStoreSettings(sid, { free_delivery_threshold: nn(flags.threshold) || null, delivery_conditions: flags.conditions.trim() || null }); }, onSuccess: () => toast.ok(l('تم الحفظ', 'Enregistré', 'Saved')), onError: (e) => toast.err(errText(e, l)) });
  const name = (c: number) => wl.data?.find((w) => w.code === c);
  const exportX = () => void downloadXlsx('delivery-prices', 'Delivery', [{ header: 'code', key: 'code', width: 7 }, { header: 'wilaya', key: 'wilaya', width: 20 }, { header: 'available (1/0)', key: 'av', width: 14 }, { header: 'home_price', key: 'home', width: 12 }, { header: 'office_price', key: 'office', width: 12 }, { header: 'eta_min_days', key: 'emin', width: 12 }, { header: 'eta_max_days', key: 'emax', width: 12 }],
    rows.map((r) => ({ code: r.wilaya_code, wilaya: name(r.wilaya_code)?.name_fr, av: r.is_available ? 1 : 0, home: r.home_price, office: r.office_price, emin: r.eta_days_min, emax: r.eta_days_max })));
  const importX = async (f: File) => {
    try {
      const data = await readXlsx(f); const changed = new Set<number>(); const next = [...rows];
      for (const d of data) {
        const code = Number(d['code']); const r = next.find((x) => x.wilaya_code === code); if (!r) continue;
        const num = (k: string) => { const v = (d[k] ?? '').trim(); if (v !== '' && !(Number.isFinite(Number(v)) && Number(v) >= 0)) throw new Error(`${k}: ${v}`); return v; };
        r.is_available = ['1', 'true', 'yes'].includes((d['available (1/0)'] ?? '').toLowerCase()); r.home_price = num('home_price'); r.office_price = num('office_price'); r.eta_days_min = num('eta_min_days'); r.eta_days_max = num('eta_max_days'); changed.add(code);
      }
      setRows(next); setDirty((s) => new Set([...s, ...changed])); toast.ok(l(`تم استيراد ${changed.size} ولاية — اضغط حفظ`, `${changed.size} wilayas importées — cliquez Enregistrer`, `${changed.size} wilayas imported — press Save`));
    } catch (e) { toast.err(l('ملف غير صالح: ', 'Fichier invalide : ', 'Invalid file: ') + (e as Error).message); }
  };
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-xl font-bold">{l('أسعار التوصيل (69 ولاية)', 'Tarifs de livraison (69 wilayas)', 'Delivery rates (69 wilayas)')}</h1>
        <div className="flex flex-wrap gap-2"><button className="btn-ghost text-sm" onClick={exportX}><Download size={16} />Excel</button>
          {edit && <><button className="btn-ghost text-sm" onClick={() => file.current?.click()}><Upload size={16} />{l('استيراد Excel', 'Importer Excel', 'Import Excel')}</button><input ref={file} type="file" accept=".xlsx" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) void importX(f); e.target.value = ''; }} />
            <button className="btn-accent text-sm" disabled={!dirty.size || saveRows.isPending} onClick={() => saveRows.mutate()}>{l(`حفظ (${dirty.size})`, `Enregistrer (${dirty.size})`, `Save (${dirty.size})`)}</button></>}</div></div>
      <p className="card p-3 text-sm text-muted">{l('لا توجد أسعار افتراضية: كل ولاية غير مفعّلة حتى تحدد أنت سعرها.', 'Aucun tarif par défaut : chaque wilaya reste désactivée tant que vous n\'avez pas fixé votre prix.', 'There are no default prices: every wilaya stays disabled until you set your own rate.')}</p>
      <div className="card grid gap-3 p-4 md:grid-cols-4"><label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={!edit} checked={flags.home} onChange={(e) => setFlags({ ...flags, home: e.target.checked })} />{l('التوصيل للمنزل', 'Livraison à domicile', 'Home delivery')}</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={!edit} checked={flags.office} onChange={(e) => setFlags({ ...flags, office: e.target.checked })} />{l('التوصيل للمكتب', 'Livraison bureau', 'Office delivery')}</label>
        <input className="input" type="number" min={0} disabled={!edit} value={flags.threshold} onChange={(e) => setFlags({ ...flags, threshold: e.target.value })} placeholder={l('توصيل مجاني فوق (د.ج)', 'Gratuit au-delà de (DA)', 'Free above (DZD)')} aria-label="free delivery threshold" />
        <button className="btn-ghost text-sm" disabled={!edit || saveFlags.isPending} onClick={() => saveFlags.mutate()}>{l('حفظ الإعدادات', 'Enregistrer', 'Save settings')}</button>
        <textarea className="input md:col-span-4" disabled={!edit} value={flags.conditions} onChange={(e) => setFlags({ ...flags, conditions: e.target.value })} placeholder={l('شروط التوصيل (تظهر للزبون)', 'Conditions de livraison (visibles du client)', 'Delivery conditions (shown to customers)')} aria-label="conditions" /></div>
      <div className="card overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead className="bg-brand-light text-ink"><tr>{[l('الولاية', 'Wilaya', 'Wilaya'), l('متاح', 'Actif', 'On'), l('سعر المنزل', 'Domicile', 'Home'), l('سعر المكتب', 'Bureau', 'Office'), l('أيام (من)', 'Jours min', 'Days min'), l('أيام (إلى)', 'Jours max', 'Days max')].map((h) => <th key={h} className="p-2 text-start">{h}</th>)}</tr></thead>
        <tbody className="divide-y dark:divide-slate-700">{rows.map((r) => { const w = name(r.wilaya_code); return (
          <tr key={r.wilaya_code} className={dirty.has(r.wilaya_code) ? 'bg-brand-light/40 dark:bg-slate-700' : ''}><td className="p-2">{r.wilaya_code} — {w ? (ar ? w.name_ar : w.name_fr) : ''}</td>
            <td className="p-2"><input type="checkbox" disabled={!edit} checked={r.is_available} onChange={(e) => patch(r.wilaya_code, { is_available: e.target.checked })} aria-label="available" /></td>
            {(['home_price', 'office_price', 'eta_days_min', 'eta_days_max'] as const).map((k) => <td key={k} className="p-1"><input className="input w-24 py-1" type="number" min={0} disabled={!edit} value={r[k]} onChange={(e) => patch(r.wilaya_code, { [k]: e.target.value })} aria-label={k} /></td>)}</tr>); })}</tbody></table></div>
    </section>
  );
}
