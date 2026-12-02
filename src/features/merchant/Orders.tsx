import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Printer, X } from 'lucide-react';
import { merchantOrders, updateOrder, wilayas as fetchWilayas } from '@/services/api';
import { useMerchantStore } from '@/hooks/useMerchantStore';
import { useL } from '@/hooks/useL';
import { downloadXlsx } from '@/lib/excel';
import { formatDZD, fmtDateTime } from '@/lib/format';
import { errText, toast } from '@/stores/toast';
import { ORDER_STATUSES, type OrderStatus } from '@/types';
import { useTitle } from '@/hooks/useTitle';

/* eslint-disable @typescript-eslint/no-explicit-any */
const LBL: Record<OrderStatus, [string, string, string]> = { new: ['جديد', 'Nouveau', 'New'], confirmed: ['مؤكد', 'Confirmé', 'Confirmed'], preparing: ['قيد التحضير', 'En préparation', 'Preparing'], shipped: ['تم الشحن', 'Expédié', 'Shipped'], delivered: ['تم التسليم', 'Livré', 'Delivered'], cancelled: ['ملغى', 'Annulé', 'Cancelled'], returned: ['مرتجع', 'Retourné', 'Returned'] };
const COLOR: Record<OrderStatus, string> = { new: 'bg-blue-100 text-blue-800', confirmed: 'bg-indigo-100 text-indigo-800', preparing: 'bg-amber-100 text-amber-800', shipped: 'bg-purple-100 text-purple-800', delivered: 'bg-emerald-100 text-emerald-800', cancelled: 'bg-red-100 text-red-800', returned: 'bg-gray-200 text-gray-800' };
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const itemsText = (o: any) => (o.order_items as any[]).map((i) => `${i.title}${Object.keys(i.attributes ?? {}).length ? ` (${Object.values(i.attributes).join('/')})` : ''} x${i.quantity}`).join(' | ');

function printDoc(kind: 'invoice' | 'label', o: any, storeName: string, wName: string) {
  const w = window.open('', '_blank', 'noopener,width=800,height=900'); if (!w) { toast.err('Popup blocked'); return; }
  const rows = (o.order_items as any[]).map((i) => `<tr><td>${esc(i.title)} ${esc(Object.values(i.attributes ?? {}).join(' / '))}</td><td>${i.quantity}</td><td>${i.unit_price_dzd}</td><td>${i.unit_price_dzd * i.quantity}</td></tr>`).join('');
  const body = kind === 'invoice'
    ? `<h1>${esc(storeName)}</h1><h2>Facture / Invoice #${o.order_number}</h2><p>Réf: <b>${esc(o.reference)}</b> — ${new Date(o.created_at).toLocaleDateString('fr-DZ')}</p><p><b>${esc(o.customer_name)}</b> — ${esc(o.customer_phone)}<br>${esc(o.address)}, ${esc(o.commune)}, ${esc(wName)}</p>
       <table><tr><th>Article</th><th>Qté</th><th>PU</th><th>Total</th></tr>${rows}</table><p>Sous-total: ${o.subtotal_dzd} DA<br>Livraison: ${o.delivery_price_dzd} DA<br>Remise: -${o.discount_dzd} DA<br><b style="font-size:18px">TOTAL: ${o.total_dzd} DA</b><br>Paiement: ${esc(o.payment_method)}</p>`
    : `<div class="label"><h2>${esc(storeName)}</h2><p style="font-size:20px"><b>${esc(o.customer_name)}</b></p><p style="font-size:22px"><b>${esc(o.customer_phone)}</b></p><p style="font-size:18px">${esc(o.address)}<br>${esc(o.commune)} — ${esc(wName)}</p><p>${o.delivery_type === 'home' ? 'Domicile / Home' : 'Bureau / Office'}</p><p style="font-size:26px"><b>${o.payment_method === 'cod' ? 'COD: ' + o.total_dzd + ' DA' : 'PAYÉ / PAID'}</b></p><p>#${o.order_number} · ${esc(o.reference)}</p></div>`;
  w.document.write(`<html><head><title>#${o.order_number}</title><style>body{font-family:Arial,sans-serif;padding:24px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ccc;padding:6px;text-align:start}.label{border:3px solid #000;padding:16px;max-width:480px}</style></head><body>${body}<script>window.onload=()=>window.print()</script></body></html>`); w.document.close();
}

export default function Orders() {
  const { l, ar, lang } = useL(); useTitle(l('الطلبات', 'Commandes', 'Orders'));
  const { store, can } = useMerchantStore(); const qc = useQueryClient(); const sid = store!.id; const manage = can('orders.manage');
  const [q, setQ] = useState(''); const [st, setSt] = useState(''); const [wil, setWil] = useState(''); const [from, setFrom] = useState(''); const [to, setTo] = useState(''); const [sel, setSel] = useState<Set<string>>(new Set()); const [open, setOpen] = useState<any>(null); const [note, setNote] = useState('');
  const orders = useQuery({ queryKey: ['orders', sid], queryFn: () => merchantOrders(sid), refetchInterval: 30_000 });
  const wl = useQuery({ queryKey: ['wilayas'], queryFn: fetchWilayas, staleTime: 86_400_000 });
  const wname = (c: number) => { const w = wl.data?.find((x) => x.code === c); return w ? (ar ? w.name_ar : w.name_fr) : String(c); };
  const rows = useMemo(() => (orders.data ?? []).filter((o: any) => (!st || o.status === st) && (!wil || String(o.wilaya_code) === wil) && (!from || o.created_at >= from) && (!to || o.created_at <= `${to}T23:59:59`)
    && (!q || `${o.order_number} ${o.reference} ${o.customer_name} ${o.customer_phone}`.toLowerCase().includes(q.toLowerCase()))), [orders.data, st, wil, from, to, q]);
  const set = useMutation({ mutationFn: (v: { id: string; status?: string; internal_notes?: string }) => updateOrder(v.id, { status: v.status, internal_notes: v.internal_notes }),
    onSuccess: (_d, v) => { void qc.invalidateQueries({ queryKey: ['orders'] }); void qc.invalidateQueries({ queryKey: ['mproducts'] }); toast.ok(l('تم التحديث', 'Mis à jour', 'Updated')); if (open && open.id === v.id) setOpen({ ...open, ...(v.status ? { status: v.status } : {}), ...(v.internal_notes != null ? { internal_notes: v.internal_notes } : {}) }); }, onError: (e) => toast.err(errText(e, l)) });
  const exportRows = async (list: any[], name: string) => {
    if (!list.length) return toast.info(l('لا توجد طلبات للتصدير', 'Rien à exporter', 'Nothing to export'));
    await downloadXlsx(`${name}-${new Date().toISOString().slice(0, 10)}`, 'Orders', [
      { header: 'Order #', key: 'n', width: 9 }, { header: 'Reference', key: 'ref', width: 14 }, { header: 'Date', key: 'date', width: 18 }, { header: 'Customer', key: 'cust', width: 22 }, { header: 'Phone', key: 'phone', width: 14 }, { header: 'Wilaya', key: 'wilaya', width: 16 }, { header: 'Commune', key: 'commune', width: 16 },
      { header: 'Address', key: 'addr', width: 30 }, { header: 'Delivery type', key: 'dt', width: 12 }, { header: 'Products', key: 'items', width: 44 }, { header: 'Quantity', key: 'qty', width: 9 }, { header: 'Subtotal (DA)', key: 'sub', width: 13 }, { header: 'Delivery (DA)', key: 'del', width: 13 }, { header: 'Discount (DA)', key: 'disc', width: 13 }, { header: 'Total (DA)', key: 'total', width: 12 }, { header: 'Payment', key: 'pay', width: 14 }, { header: 'Status', key: 'status', width: 12 }],
      list.map((o) => ({ n: o.order_number, ref: o.reference, date: fmtDateTime(o.created_at, 'fr'), cust: o.customer_name, phone: o.customer_phone, wilaya: wl.data?.find((w) => w.code === o.wilaya_code)?.name_fr ?? o.wilaya_code, commune: o.commune, addr: o.address, dt: o.delivery_type, items: itemsText(o), qty: (o.order_items as any[]).reduce((a, i) => a + i.quantity, 0), sub: o.subtotal_dzd, del: o.delivery_price_dzd, disc: o.discount_dzd, total: o.total_dzd, pay: o.payment_method, status: o.status })));
  };
  const toggle = (id: string) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-xl font-bold">{l('الطلبات', 'Commandes', 'Orders')} <span className="text-sm text-muted">{rows.length}</span></h1>
        <div className="flex flex-wrap gap-2"><button className="btn-ghost text-sm" onClick={() => void exportRows(rows, 'orders')}><Download size={16} />{l('تصدير الكل (المفلتر)', 'Exporter (filtrées)', 'Export (filtered)')}</button>
          <button className="btn-ghost text-sm" disabled={!sel.size} onClick={() => void exportRows((orders.data ?? []).filter((o: any) => sel.has(o.id)), 'orders-selected')}><Download size={16} />{l(`تصدير المحدد (${sel.size})`, `Exporter sélection (${sel.size})`, `Export selected (${sel.size})`)}</button></div></div>
      <div className="grid gap-2 md:grid-cols-5">
        <input className="input md:col-span-2" value={q} onChange={(e) => setQ(e.target.value)} placeholder={l('رقم/اسم/هاتف/مرجع', 'N° / nom / tél / réf.', 'No. / name / phone / ref')} aria-label="search" />
        <select className="input" value={st} onChange={(e) => setSt(e.target.value)} aria-label="status"><option value="">{l('كل الحالات', 'Tous statuts', 'All statuses')}</option>{ORDER_STATUSES.map((s) => <option key={s} value={s}>{l(...LBL[s])}</option>)}</select>
        <select className="input" value={wil} onChange={(e) => setWil(e.target.value)} aria-label="wilaya"><option value="">{l('كل الولايات', 'Toutes wilayas', 'All wilayas')}</option>{wl.data?.map((w) => <option key={w.code} value={w.code}>{w.code} — {ar ? w.name_ar : w.name_fr}</option>)}</select>
        <div className="flex gap-1"><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="from" /><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="to" /></div></div>
      {orders.isLoading && <div className="skeleton h-40" />}
      {orders.data && rows.length === 0 && <div className="card p-10 text-center text-muted">{l('لا توجد طلبات', 'Aucune commande', 'No orders')}</div>}
      <ul className="space-y-2">{rows.map((o: any, i) => (
        <li key={o.id} className="card flex animate-fade-up flex-wrap items-center gap-3 p-3 text-sm" style={{ animationDelay: `${Math.min(i, 8) * 30}ms` }}>
          <input type="checkbox" checked={sel.has(o.id)} onChange={() => toggle(o.id)} aria-label="select" />
          <button className="min-w-0 flex-1 text-start" onClick={() => { setOpen(o); setNote(o.internal_notes ?? ''); }}><b>#{o.order_number}</b> · {o.customer_name} · <span dir="ltr">{o.customer_phone}</span><br /><span className="text-muted">{wname(o.wilaya_code)} · {fmtDateTime(o.created_at, lang)}</span></button>
          <b>{formatDZD(o.total_dzd, lang)}</b><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${COLOR[o.status as OrderStatus]}`}>{l(...LBL[o.status as OrderStatus])}</span></li>))}</ul>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40" onClick={() => setOpen(null)}>
          <aside onClick={(e) => e.stopPropagation()} className="h-full w-full max-w-md animate-fade-in space-y-3 overflow-y-auto bg-white p-5 dark:bg-slate-800">
            <div className="flex items-center justify-between"><h2 className="text-lg font-bold">#{open.order_number} <span className="text-sm text-muted" dir="ltr">{open.reference}</span></h2><button onClick={() => setOpen(null)} aria-label="close"><X /></button></div>
            <p><b>{open.customer_name}</b> · <a className="underline" href={`tel:${open.customer_phone}`} dir="ltr">{open.customer_phone}</a></p>
            <p className="text-sm">{open.address}, {open.commune}, {wname(open.wilaya_code)} · {open.delivery_type === 'home' ? l('منزل', 'Domicile', 'Home') : l('مكتب', 'Bureau', 'Office')}</p>
            <ul className="divide-y rounded-xl border text-sm dark:border-slate-600">{(open.order_items as any[]).map((i) => <li key={i.id} className="flex justify-between p-2"><span>{i.title} {Object.values(i.attributes ?? {}).join(' / ')} × {i.quantity}</span><span>{formatDZD(i.unit_price_dzd * i.quantity, lang)}</span></li>)}</ul>
            <p className="text-sm">{l('المجموع الفرعي', 'Sous-total', 'Subtotal')}: {formatDZD(open.subtotal_dzd, lang)} · {l('التوصيل', 'Livraison', 'Delivery')}: {formatDZD(open.delivery_price_dzd, lang)} · {l('خصم', 'Remise', 'Discount')}: {formatDZD(open.discount_dzd, lang)}<br /><b className="text-lg">{formatDZD(open.total_dzd, lang)}</b> · {open.payment_method}</p>
            {manage && <div className="flex flex-wrap gap-1">{ORDER_STATUSES.map((s) => <button key={s} disabled={s === open.status || set.isPending} onClick={() => { if (['cancelled', 'returned'].includes(s) && !confirm(l('تأكيد؟ لا يمكن التراجع.', 'Confirmer ? Irréversible.', 'Confirm? This cannot be undone.'))) return; set.mutate({ id: open.id, status: s }); }} className={`rounded-full px-3 py-1 text-xs font-semibold transition ${s === open.status ? COLOR[s] : 'bg-gray-100 hover:bg-brand-light dark:bg-slate-700'}`}>{l(...LBL[s])}</button>)}</div>}
            <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder={l('ملاحظات داخلية', 'Notes internes', 'Internal notes')} aria-label="notes" disabled={!manage} />
            <div className="flex flex-wrap gap-2">{manage && <button className="btn-ghost text-sm" onClick={() => set.mutate({ id: open.id, internal_notes: note })}>{l('حفظ الملاحظة', 'Enregistrer la note', 'Save note')}</button>}
              <button className="btn-ghost text-sm" onClick={() => printDoc('invoice', open, store!.name, wname(open.wilaya_code))}><Printer size={16} />{l('فاتورة', 'Facture', 'Invoice')}</button>
              <button className="btn-ghost text-sm" onClick={() => printDoc('label', open, store!.name, wname(open.wilaya_code))}><Printer size={16} />{l('ملصق الشحن', 'Étiquette', 'Shipping label')}</button></div>
          </aside>
        </div>)}
    </section>
  );
}
