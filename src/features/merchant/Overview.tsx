import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertTriangle, Banknote, Boxes, ClipboardList, Clock, Users, CheckCircle2, XCircle } from 'lucide-react';
import { merchantOrders, overview, salesSeries, topProducts, merchantProducts, deliveryWilayas, storePaymentMethods } from '@/services/api';
import { StoreLinkCard } from './StoreLinks';
import { CountUp } from '@/components/common/Motion';
import { Plus, Share2, Truck } from 'lucide-react';
import { useMerchantStore } from '@/hooks/useMerchantStore';
import { useL } from '@/hooks/useL';
import { formatDZD, fmtDateTime } from '@/lib/format';
import { Reveal } from '@/components/common/Reveal';
import { useTitle } from '@/hooks/useTitle';

const RANGES: { d: number; b: string; k: [string, string, string] }[] = [{ d: 1, b: 'day', k: ['اليوم', "Aujourd'hui", 'Today'] }, { d: 7, b: 'day', k: ['أسبوع', 'Semaine', 'Week'] }, { d: 30, b: 'day', k: ['شهر', 'Mois', 'Month'] }, { d: 365, b: 'month', k: ['سنة', 'Année', 'Year'] }];

export default function Overview() {
  const { l, lang } = useL(); useTitle(l('نظرة عامة', 'Aperçu', 'Overview'));
  const { store } = useMerchantStore(); const [r, setR] = useState(2); const range = RANGES[r]!;
  const to = new Date(); const from = new Date(Date.now() - range.d * 86400000);
  const sid = store!.id; const key = [sid, range.d];
  const ov = useQuery({ queryKey: ['ov', ...key], queryFn: () => overview(sid, from.toISOString(), to.toISOString()) });
  const series = useQuery({ queryKey: ['series', ...key], queryFn: () => salesSeries(sid, from.toISOString(), to.toISOString(), range.b) });
  const top = useQuery({ queryKey: ['top', ...key], queryFn: () => topProducts(sid, from.toISOString(), to.toISOString()) });
  const orders = useQuery({ queryKey: ['orders', sid], queryFn: () => merchantOrders(sid) });
  const prods = useQuery({ queryKey: ['mproducts', sid], queryFn: () => merchantProducts(sid) });
  const dw = useQuery({ queryKey: ['dw', sid], queryFn: () => deliveryWilayas(sid) }); const pm = useQuery({ queryKey: ['spm', sid], queryFn: () => storePaymentMethods(sid) });
  const steps = [[l('أضف منتجًا', 'Ajouter un produit', 'Add a product'), (prods.data?.length ?? 0) > 0, '/merchant/products/new'], [l('حدد أسعار التوصيل', 'Fixer les tarifs de livraison', 'Set delivery rates'), !!dw.data?.some((r: { is_available: boolean }) => r.is_available), '/merchant/delivery'], [l('فعّل طريقة دفع', 'Activer un moyen de paiement', 'Enable a payment method'), !!pm.data?.some((m: { is_active: boolean }) => m.is_active), '/merchant/settings']] as const;
  const doneN = steps.filter((x) => x[1]).length;
  const o = ov.data; const st = (o?.by_status ?? {}) as Record<string, number>;
  const low = (prods.data ?? []).filter((p) => p.track_stock && p.stock <= p.low_stock_threshold && !(p.product_variants?.length));
  const cards = [
    [Banknote, l('إجمالي المبيعات', 'Ventes', 'Sales'), o ? formatDZD(o.revenue_dzd, lang) : '…'], [ClipboardList, l('الطلبات', 'Commandes', 'Orders'), o?.orders_total],
    [Clock, l('قيد الانتظار', 'En attente', 'Pending'), (st.new ?? 0) + (st.confirmed ?? 0) + (st.preparing ?? 0)], [CheckCircle2, l('مكتملة', 'Livrées', 'Delivered'), st.delivered ?? 0],
    [XCircle, l('ملغاة', 'Annulées', 'Cancelled'), st.cancelled ?? 0], [Users, l('الزبائن', 'Clients', 'Customers'), o?.customers], [Boxes, l('المنتجات', 'Produits', 'Products'), o?.products],
  ] as const;
  const data = (series.data ?? []).map((x: { period: string; revenue: number; orders: number }) => ({ ...x, label: x.period.slice(range.b === 'month' ? 0 : 5, range.b === 'month' ? 7 : 10) }));
  return (
    <div className="space-y-5">
      <StoreLinkCard slug={store!.slug} name={store!.name} />
      {doneN < steps.length && (
        <section className="card animate-fade-up space-y-3 p-4"><div className="flex items-center justify-between"><h3 className="font-bold">{l('ابدأ بيعك في 3 خطوات', 'Lancez-vous en 3 étapes', 'Get selling in 3 steps')}</h3><span className="chip">{doneN}/{steps.length}</span></div>
          <div className="h-2 overflow-hidden rounded-full bg-gray-200 dark:bg-slate-700"><div className="h-full rounded-full bg-gradient-to-r from-brand to-brand-dark transition-all duration-700" style={{ width: `${(doneN / steps.length) * 100}%` }} /></div>
          <ul className="space-y-2">{steps.map(([label, ok, to]) => <li key={to}><Link to={to} className={`flex items-center gap-3 rounded-2xl p-3 transition hover:bg-brand-light dark:hover:bg-slate-700 ${ok ? 'opacity-60' : ''}`}><span className={`grid h-7 w-7 place-items-center rounded-full text-sm text-white ${ok ? 'bg-emerald-500' : 'bg-brand'}`}>{ok ? '✓' : '→'}</span><span className={ok ? 'line-through' : 'font-semibold'}>{label}</span></Link></li>)}</ul></section>)}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Link to="/merchant/products/new" className="btn-accent flex-col py-4 text-sm"><Plus size={22} />{l('منتج جديد', 'Nouveau produit', 'New product')}</Link>
        <Link to="/merchant/orders" className="btn-ghost flex-col py-4 text-sm"><ClipboardList size={22} />{l('الطلبات', 'Commandes', 'Orders')}</Link>
        <Link to="/merchant/delivery" className="btn-ghost flex-col py-4 text-sm"><Truck size={22} />{l('التوصيل', 'Livraison', 'Delivery')}</Link>
        <button className="btn-ghost flex-col py-4 text-sm" onClick={() => { const u = `${location.origin}/store/${store!.slug}`; if (navigator.share) void navigator.share({ title: store!.name, url: u }); else void navigator.clipboard.writeText(u); }}><Share2 size={22} />{l('شارك متجرك', 'Partager', 'Share store')}</button></div>
      <div className="flex flex-wrap gap-2">{RANGES.map((x, i) => <button key={x.d} aria-pressed={r === i} onClick={() => setR(i)} className={`btn text-sm ${r === i ? 'bg-brand text-white' : 'bg-white shadow-card dark:bg-slate-800'}`}>{l(...x.k)}</button>)}</div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{cards.map(([Icon, label, v], i) => (
        <div key={label} className="card animate-fade-up p-4" style={{ animationDelay: `${i * 40}ms` }}><Icon className="mb-2 text-brand" aria-hidden /><p className="text-2xl font-black">{typeof v === 'number' ? <CountUp value={v} /> : (v ?? '…')}</p><p className="text-sm text-muted">{label}</p></div>))}</div>
      <Reveal><section className="card p-4"><h3 className="mb-2 font-bold">{l('المبيعات', 'Ventes', 'Sales')}</h3>
        {data.length === 0 ? <p className="py-10 text-center text-muted">{l('لا توجد بيانات في هذه الفترة', 'Aucune donnée sur la période', 'No data in this period')}</p> : (
          <div className="h-64 text-brand" dir="ltr"><ResponsiveContainer><AreaChart data={data}><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="currentColor" stopOpacity={0.6} /><stop offset="95%" stopColor="currentColor" stopOpacity={0} /></linearGradient></defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#8884" /><XAxis dataKey="label" fontSize={12} /><YAxis fontSize={12} width={60} /><Tooltip /><Area type="monotone" dataKey="revenue" stroke="currentColor" fill="url(#g)" strokeWidth={2} /></AreaChart></ResponsiveContainer></div>)}</section></Reveal>
      <div className="grid gap-4 lg:grid-cols-2">
        <Reveal><section className="card p-4"><h3 className="mb-2 font-bold">{l('الأكثر مبيعًا', 'Meilleures ventes', 'Best sellers')}</h3>
          {top.data?.length ? <div className="h-56 text-brand" dir="ltr"><ResponsiveContainer><BarChart data={top.data} layout="vertical"><XAxis type="number" fontSize={12} /><YAxis type="category" dataKey="title" width={110} fontSize={11} /><Tooltip /><Bar dataKey="quantity" fill="currentColor" radius={[0, 8, 8, 0]} /></BarChart></ResponsiveContainer></div> : <p className="text-muted">{l('لا توجد مبيعات بعد', 'Aucune vente', 'No sales yet')}</p>}</section></Reveal>
        <Reveal delay={80}><section className="card p-4"><h3 className="mb-2 flex items-center gap-2 font-bold"><AlertTriangle size={18} className="text-brand-dark" aria-hidden />{l('تنبيهات المخزون', 'Stock bas', 'Low stock')}</h3>
          {low.length === 0 ? <p className="text-muted">{l('كل شيء على ما يرام', 'Tout va bien', 'All good')}</p> : <ul className="divide-y text-sm">{low.slice(0, 8).map((p) => <li key={p.id} className="flex justify-between py-1.5"><Link className="hover:text-brand-dark" to={`/merchant/products/${p.id}`}>{p.title}</Link><b>{p.stock}</b></li>)}</ul>}</section></Reveal>
      </div>
      <Reveal><section className="card p-4"><div className="mb-2 flex justify-between"><h3 className="font-bold">{l('آخر الطلبات', 'Dernières commandes', 'Recent orders')}</h3><Link to="/merchant/orders" className="text-sm text-brand-dark underline">{l('الكل', 'Tout', 'All')}</Link></div>
        {orders.data?.length === 0 && <p className="text-muted">{l('لا توجد طلبات بعد. شارك رابط متجرك!', 'Aucune commande. Partagez votre boutique !', 'No orders yet. Share your store link!')}</p>}
        <ul className="divide-y text-sm">{orders.data?.slice(0, 6).map((x: { id: string; order_number: number; customer_name: string; total_dzd: number; status: string; created_at: string }) => <li key={x.id} className="flex flex-wrap justify-between gap-2 py-2"><span>#{x.order_number} · {x.customer_name}</span><span>{formatDZD(x.total_dzd, lang)} · {x.status} · {fmtDateTime(x.created_at, lang)}</span></li>)}</ul></section></Reveal>
    </div>
  );
}
