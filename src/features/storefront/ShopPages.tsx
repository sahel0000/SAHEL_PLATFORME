import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Flag, MessageCircle, Minus, Plus, Share2, ShoppingBag, Star, Trash2 } from 'lucide-react';
import { Facebook } from '@/components/common/Brands';
import { reportReview, shopCategories, shopProduct, shopProducts, shopReviews } from '@/services/api';
import { useCart, useStore } from './StoreShell';
import { useL } from '@/hooks/useL';
import { formatDZD, publicUrl, waLink } from '@/lib/format';
import { colorCss } from '@/lib/colors';
import { toast, errText } from '@/stores/toast';
import { Reveal } from '@/components/common/Reveal';
import type { Product, Variant } from '@/types';

const price = (p: { price_dzd: number; sale_price_dzd: number | null }) => p.sale_price_dzd ?? p.price_dzd;
const firstImg = (p: Product) => [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0];
const soldOut = (p: Product) => (p.product_variants?.length ? p.product_variants.every((v) => !v.is_available || v.stock <= 0) : p.track_stock && p.stock <= 0);

export function ProductCard({ p, i = 0 }: { p: Product; i?: number }) {
  const { base } = useStore(); const { l, lang } = useL(); const img = firstImg(p); const off = p.sale_price_dzd != null ? Math.round(100 - (p.sale_price_dzd / p.price_dzd) * 100) : 0;
  return (
    <Link to={`${base}/product/${p.id}`} className="card group block animate-fade-up overflow-hidden transition hover:-translate-y-1 hover:shadow-glow" style={{ animationDelay: `${Math.min(i, 10) * 45}ms` }}>
      <div className="relative aspect-square overflow-hidden bg-gray-100 dark:bg-slate-700">{img && <img src={publicUrl('store-assets', img.path)} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />}
        {off > 0 && <span className="absolute start-2 top-2 rounded-full px-2 py-0.5 text-xs font-bold text-white" style={{ background: 'var(--sc)' }}>-{off}%</span>}{soldOut(p) && <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1 text-center text-xs text-white">{l('نفد', 'Épuisé', 'Sold out')}</span>}</div>
      <div className="space-y-1 p-3"><h3 className="line-clamp-1 font-semibold">{p.title}</h3><p className="font-bold" style={{ color: 'var(--sc)' }}>{formatDZD(price(p), lang)}{p.sale_price_dzd != null && <s className="ms-2 text-xs font-normal text-muted">{formatDZD(p.price_dzd, lang)}</s>}</p>
        {p.rating_count > 0 && <p className="flex items-center gap-1 text-xs text-muted"><Star size={12} className="fill-amber-400 text-amber-400" />{p.rating_avg} ({p.rating_count})</p>}</div>
    </Link>
  );
}

export function ShopHome() {
  const { store } = useStore(); const { l } = useL(); const [sp, setSp] = useSearchParams(); const q = sp.get('q') ?? ''; const cat = sp.get('cat') ?? '';
  const cats = useQuery({ queryKey: ['shop-cats', store.id], queryFn: () => shopCategories(store.id) });
  const prods = useQuery({ queryKey: ['shop-products', store.id, q, cat], queryFn: () => shopProducts(store.id, { q, category: cat }) });
  const featured = useMemo(() => (prods.data ?? []).filter((p) => p.is_featured).slice(0, 4), [prods.data]);
  useEffect(() => { if (sp.get('focus') === 'search') document.getElementById('shop-search')?.focus(); }, [sp]);
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); n.delete('focus'); setSp(n); };
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl text-white" style={{ background: `linear-gradient(135deg, var(--sc), #00000055)` }}>
        {store.banner_path && <img src={publicUrl('store-assets', store.banner_path)} alt="" className="absolute inset-0 h-full w-full object-cover opacity-70" />}
        <div className="relative space-y-2 bg-gradient-to-t from-black/50 to-transparent p-6 md:p-12"><h1 className="animate-fade-up text-2xl font-extrabold md:text-4xl">{store.name}</h1>{store.description && <p className="max-w-xl animate-fade-up text-white/90" style={{ animationDelay: '80ms' }}>{store.description}</p>}</div></section>
      <div className="flex flex-wrap gap-2"><input id="shop-search" className="input max-w-sm" defaultValue={q} onKeyDown={(e) => e.key === 'Enter' && set('q', (e.target as HTMLInputElement).value)} placeholder={l('ابحث في المتجر…', 'Rechercher…', 'Search the store…')} aria-label="search" />
        <button className={`btn text-sm ${!cat ? 'text-white' : 'bg-white shadow-card dark:bg-slate-800'}`} style={!cat ? { background: 'var(--sc)' } : undefined} onClick={() => set('cat', '')}>{l('الكل', 'Tout', 'All')}</button>
        {cats.data?.map((c) => <button key={c.id} className={`btn text-sm ${cat === c.id ? 'text-white' : 'bg-white shadow-card dark:bg-slate-800'}`} style={cat === c.id ? { background: 'var(--sc)' } : undefined} onClick={() => set('cat', c.id)}>{c.name}</button>)}</div>
      {featured.length > 0 && !q && !cat && <Reveal><section><h2 className="mb-3 text-lg font-bold">{l('منتجات مميزة', 'À la une', 'Featured')}</h2><div className="grid grid-cols-2 gap-3 md:grid-cols-4">{featured.map((p, i) => <ProductCard key={p.id} p={p} i={i} />)}</div></section></Reveal>}
      <section><h2 className="mb-3 text-lg font-bold">{l('كل المنتجات', 'Tous les produits', 'All products')}</h2>
        {prods.isLoading && <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton aspect-[4/5]" />)}</div>}
        {prods.data?.length === 0 && <p className="py-10 text-center text-muted">{l('لا توجد منتجات', 'Aucun produit', 'No products')}</p>}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">{prods.data?.map((p, i) => <ProductCard key={p.id} p={p} i={i} />)}</div></section>
    </div>
  );
}

export function ProductPage() {
  const { id = '' } = useParams(); const { store, base } = useStore(); const { l, ar, lang } = useL(); const nav = useNavigate(); const add = useCart((s) => s.add);
  const q = useQuery({ queryKey: ['shop-product', id], queryFn: () => shopProduct(id) });
  const [sel, setSel] = useState<Record<string, string>>({}); const [qty, setQty] = useState(1); const [active, setActive] = useState(0); const [sort, setSort] = useState<'new' | 'top'>('new');
  const reviews = useQuery({ queryKey: ['shop-reviews', id, sort], queryFn: () => shopReviews(id, sort) });
  const related = useQuery({ queryKey: ['related', q.data?.category_id], queryFn: () => shopProducts(store.id, { category: q.data!.category_id! }), enabled: !!q.data?.category_id });
  const rep = useMutation({ mutationFn: (rid: string) => { const r = prompt(l('سبب الإبلاغ', 'Motif du signalement', 'Reason')); if (!r || r.trim().length < 3) return Promise.resolve(); return reportReview(rid, r).then(() => toast.ok(l('تم الإبلاغ', 'Signalé', 'Reported'))); }, onError: (e) => toast.err(errText(e, l)) });
  const p = q.data; const vars: Variant[] = useMemo(() => p?.product_variants ?? [], [p]);
  const keys = useMemo(() => [...new Set(vars.flatMap((v) => Object.keys(v.attributes)))], [vars]);
  useEffect(() => { if (vars.length && Object.keys(sel).length === 0) { const first = vars.find((v) => v.is_available && v.stock > 0) ?? vars[0]; if (first) setSel(first.attributes); } }, [vars, sel]);
  if (q.isLoading) return <div className="skeleton h-96" />;
  if (!p) return <p className="py-10 text-center text-muted">{l('المنتج غير متاح', 'Produit indisponible', 'Product unavailable')}</p>;
  const match = vars.find((v) => keys.every((k) => (v.attributes[k] ?? '') === (sel[k] ?? ''))); const hasVars = vars.length > 0;
  const stock = hasVars ? (match && match.is_available ? match.stock : 0) : p.track_stock ? p.stock : 999; const out = stock <= 0;
  const unit = match?.price_dzd ?? price(p);
  const imgs = [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order); const colorImgs = sel.color ? imgs.filter((i) => i.color?.toLowerCase() === sel.color!.toLowerCase()) : [];
  const gallery = colorImgs.length ? colorImgs : imgs;
  const optionAvailable = (k: string, val: string) => vars.some((v) => v.attributes[k] === val && v.is_available && v.stock > 0 && keys.filter((o) => o !== k).every((o) => !sel[o] || v.attributes[o] === sel[o]));
  const line = () => ({ productId: p.id, variantId: match?.id ?? null, qty });
  const url = `${location.origin}${base}/product/${p.id}`;
  const share = async () => { if (navigator.share) { try { await navigator.share({ title: p.title, url }); } catch { /* cancelled */ } } else { await navigator.clipboard.writeText(url); toast.ok(l('تم نسخ الرابط', 'Lien copié', 'Link copied')); } };
  return (
    <article className="space-y-8 pb-24 md:pb-0">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="animate-fade-up"><div className="aspect-square overflow-hidden rounded-2xl bg-gray-100 dark:bg-slate-700">{gallery[active] && <img key={gallery[active]!.path} src={publicUrl('store-assets', gallery[active]!.path)} alt={p.title} className="h-full w-full animate-fade-in object-contain" />}</div>
          <div className="mt-2 flex gap-2 overflow-x-auto">{gallery.map((im, i) => <button key={im.id} onClick={() => setActive(i)} aria-label={`${i + 1}`} className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border-2 transition ${i === active ? '' : 'border-transparent opacity-70'}`} style={i === active ? { borderColor: 'var(--sc)' } : undefined}><img src={publicUrl('store-assets', im.path)} alt="" loading="lazy" className="h-full w-full object-cover" /></button>)}</div>
          {p.video_url && (/\.(mp4|webm)(\?|$)/i.test(p.video_url) ? <video src={p.video_url} controls className="mt-3 w-full rounded-xl" /> : <a href={p.video_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block underline">▶ {l('شاهد الفيديو', 'Voir la vidéo', 'Watch video')}</a>)}</div>
        <div className="animate-fade-up space-y-4" style={{ animationDelay: '80ms' }}>
          <h1 className="text-2xl font-extrabold">{p.title}</h1>
          <p className="text-3xl font-extrabold" style={{ color: 'var(--sc)' }}>{formatDZD(unit, lang)}{!match?.price_dzd && p.sale_price_dzd != null && <s className="ms-3 text-base font-normal text-muted">{formatDZD(p.price_dzd, lang)}</s>}</p>
          {p.rating_count > 0 && <p className="flex items-center gap-1 text-sm"><Star size={16} className="fill-amber-400 text-amber-400" />{p.rating_avg} · {p.rating_count} {l('تقييم', 'avis', 'reviews')}</p>}
          {keys.map((k) => { const vals = [...new Set(vars.map((v) => v.attributes[k]).filter(Boolean))] as string[]; return (
            <div key={k}><p className="mb-1 text-sm font-semibold capitalize">{k === 'color' ? l('اللون', 'Couleur', 'Color') : k === 'size' ? l('المقاس', 'Taille', 'Size') : k}: <span className="font-normal">{sel[k]}</span></p>
              <div className="flex flex-wrap gap-2">{vals.map((val) => { const ok = optionAvailable(k, val); const css = k === 'color' ? colorCss(val) : null; if (css) return <button key={val} onClick={() => { setSel({ ...sel, [k]: val }); setActive(0); }} aria-pressed={sel[k] === val} aria-label={val} title={val} className={`relative h-10 w-10 rounded-full border-2 transition ${sel[k] === val ? 'scale-110 ring-2 ring-offset-2' : 'border-black/15'} ${ok ? '' : 'opacity-40'}`} style={{ background: css, ...(sel[k] === val ? { borderColor: 'var(--sc)', ['--tw-ring-color' as string]: 'var(--sc)' } : {}) }}>{!ok && <span aria-hidden className="absolute inset-0 grid place-items-center text-lg text-red-600">╱</span>}</button>; return <button key={val} onClick={() => { setSel({ ...sel, [k]: val }); setActive(0); }} aria-pressed={sel[k] === val} className={`rounded-xl border-2 px-3 py-1.5 text-sm transition ${sel[k] === val ? 'text-white' : 'bg-white dark:bg-slate-800'} ${ok ? '' : 'opacity-40 line-through'}`} style={sel[k] === val ? { background: 'var(--sc)', borderColor: 'var(--sc)' } : undefined}>{val}</button>; })}</div></div>); })}
          <p className={`text-sm font-semibold ${out ? 'text-red-600' : stock <= 5 ? 'text-amber-600' : 'text-emerald-600'}`}>{out ? l('غير متوفر', 'Indisponible', 'Out of stock') : stock <= 5 ? l(`بقي ${stock} فقط`, `Plus que ${stock}`, `Only ${stock} left`) : l('متوفر', 'En stock', 'In stock')}</p>
          <div className="flex items-center gap-3"><div className="flex items-center rounded-xl border dark:border-slate-600"><button className="p-3" aria-label="-" onClick={() => setQty(Math.max(1, qty - 1))}><Minus size={16} /></button><span className="w-8 text-center font-bold">{qty}</span><button className="p-3" aria-label="+" onClick={() => setQty(Math.min(Math.min(50, stock), qty + 1))}><Plus size={16} /></button></div></div>
          <div className="flex flex-wrap gap-2"><button className="btn-store" disabled={out} onClick={() => { add(line()); toast.ok(l('أُضيف إلى السلة', 'Ajouté au panier', 'Added to cart')); }}><ShoppingBag size={18} />{l('أضف إلى السلة', 'Ajouter au panier', 'Add to cart')}</button>
            <button className="btn bg-ink text-white" disabled={out} onClick={() => { add(line()); nav(`${base}/checkout`); }}>{l('اشتر الآن', 'Acheter maintenant', 'Buy now')}</button></div>
          {store.whatsapp && <a className="btn bg-[#25D366] text-white" href={waLink(store.whatsapp, l(`مرحبًا، أريد الاستفسار عن: ${p.title} ${url}`, `Bonjour, je suis intéressé par : ${p.title} ${url}`, `Hello, I'm interested in: ${p.title} ${url}`))} target="_blank" rel="noopener noreferrer"><MessageCircle size={18} />{l('تواصل عبر واتساب', 'Contacter sur WhatsApp', 'Chat on WhatsApp')}</a>}
          <div className="flex gap-2"><a className="btn-ghost px-3 py-2" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook size={16} /></a><a className="btn-ghost px-3 py-2" href={`https://wa.me/?text=${encodeURIComponent(`${p.title} ${url}`)}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp"><MessageCircle size={16} /></a><button className="btn-ghost px-3 py-2" onClick={() => void share()} aria-label="share"><Share2 size={16} /></button></div>
          <div className="card p-3 text-sm"><b>{store.name}</b>{store.contact_phone && <span className="ms-2 text-muted" dir="ltr">{store.contact_phone}</span>}</div>
        </div></div>
      {gallery.length > 1 && <section className="mx-auto max-w-3xl space-y-3" aria-label={l('صور المنتج', 'Photos du produit', 'Product photos')}>{gallery.map((im, i) => <img key={im.id} src={publicUrl('store-assets', im.path)} alt={`${p.title} ${i + 1}`} loading="lazy" className="w-full rounded-2xl bg-gray-100 object-contain dark:bg-slate-700" />)}</section>}
      {p.description && <section className="card p-5"><h2 className="mb-2 font-bold">{l('الوصف', 'Description', 'Description')}</h2><p className="whitespace-pre-line">{p.description}</p></section>}
      <Reveal><section className="space-y-3"><div className="flex items-center justify-between"><h2 className="text-lg font-bold">{l('التقييمات', 'Avis clients', 'Reviews')}</h2><select className="input max-w-[170px]" value={sort} onChange={(e) => setSort(e.target.value as 'new' | 'top')} aria-label="sort"><option value="new">{l('الأحدث', 'Plus récents', 'Newest')}</option><option value="top">{l('الأعلى تقييمًا', 'Mieux notés', 'Highest rated')}</option></select></div>
        {reviews.data?.length === 0 && <p className="text-sm text-muted">{l('لا توجد تقييمات بعد. يمكن للمشترين بعد التسليم إضافة تقييم من صفحة تتبع الطلب.', 'Pas encore d\'avis. Les acheteurs peuvent noter après livraison via « Suivre ma commande ».', 'No reviews yet. Buyers can review after delivery from “Track my order”.')}</p>}
        {reviews.data?.map((r: { id: string; customer_name: string; rating: number; comment: string | null; photo_path: string | null; created_at: string }) => (
          <div key={r.id} className="card space-y-1 p-3 text-sm"><div className="flex justify-between"><b>{r.customer_name} <span className="text-xs font-normal text-emerald-600">✓ {l('مشترٍ موثّق', 'Achat vérifié', 'Verified purchase')}</span></b><span className="flex">{Array.from({ length: 5 }, (_, i) => <Star key={i} size={13} className={i < r.rating ? 'fill-amber-400 text-amber-400' : 'text-gray-300'} />)}</span></div>
            {r.comment && <p>{r.comment}</p>}{r.photo_path && <img src={publicUrl('review-photos', r.photo_path)} alt="" className="h-24 rounded-lg" loading="lazy" />}
            <button className="flex items-center gap-1 text-xs text-muted" onClick={() => rep.mutate(r.id)}><Flag size={12} />{l('إبلاغ', 'Signaler', 'Report')}</button></div>))}</section></Reveal>
      {(related.data?.filter((x) => x.id !== p.id).length ?? 0) > 0 && <Reveal><section><h2 className="mb-3 text-lg font-bold">{l('منتجات مشابهة', 'Produits similaires', 'Related products')}</h2><div className="grid grid-cols-2 gap-3 md:grid-cols-4">{related.data!.filter((x) => x.id !== p.id).slice(0, 4).map((x, i) => <ProductCard key={x.id} p={x} i={i} />)}</div></section></Reveal>}
      <span className="hidden">{ar}</span>
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 bg-white/95 p-3 shadow-[0_-8px_30px_rgba(0,0,0,.12)] backdrop-blur md:hidden dark:bg-slate-900/95" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + .75rem)' }}>
        <div className="min-w-0 flex-1"><p className="truncate text-xs text-muted">{p.title}</p><p className="font-black" style={{ color: 'var(--sc)' }}>{formatDZD(unit, lang)}</p></div>
        <button className="btn-ghost px-4" disabled={out} aria-label={l('أضف إلى السلة', 'Ajouter', 'Add')} onClick={() => { add(line()); toast.ok(l('أُضيف إلى السلة', 'Ajouté au panier', 'Added to cart')); }}><ShoppingBag size={20} /></button>
        <button className="btn-store px-6" disabled={out} onClick={() => { add(line()); nav(`${base}/checkout`); }}>{out ? l('نفد', 'Épuisé', 'Sold out') : l('اشتر الآن', 'Acheter', 'Buy now')}</button></div>
    </article>
  );
}

export function CartPage() {
  const { base } = useStore(); const { l, lang } = useL(); const { lines, setQty, remove } = useCart();
  const items = useQuery({ queryKey: ['cart-items', lines.map((x) => x.productId).join()], queryFn: async () => Object.fromEntries((await Promise.all([...new Set(lines.map((x) => x.productId))].map((id) => shopProduct(id)))).filter(Boolean).map((p) => [p!.id, p!])), enabled: lines.length > 0 });
  const rows = lines.map((ln) => { const p = items.data?.[ln.productId]; const v = p?.product_variants?.find((x) => x.id === ln.variantId); return { ln, p, v, unit: p ? (v?.price_dzd ?? price(p)) : 0 }; });
  const total = rows.reduce((a, r) => a + r.unit * r.ln.qty, 0);
  if (lines.length === 0) return <div className="py-16 text-center"><ShoppingBag className="mx-auto mb-3 text-muted" size={48} /><p className="mb-3 text-muted">{l('السلة فارغة', 'Votre panier est vide', 'Your cart is empty')}</p><Link to={base} className="btn-store">{l('تابع التسوق', 'Continuer vos achats', 'Continue shopping')}</Link></div>;
  return (
    <div className="mx-auto max-w-2xl space-y-3"><h1 className="text-xl font-bold">{l('السلة', 'Panier', 'Cart')}</h1>
      {rows.map(({ ln, p, v, unit }) => p && (
        <div key={`${ln.productId}-${ln.variantId}`} className="card flex animate-fade-up items-center gap-3 p-3"><div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-gray-100 dark:bg-slate-700">{firstImg(p) && <img src={publicUrl('store-assets', firstImg(p)!.path)} alt="" className="h-full w-full object-cover" />}</div>
          <div className="min-w-0 flex-1"><p className="truncate font-semibold">{p.title}</p>{v && <p className="text-xs text-muted">{Object.values(v.attributes).join(' / ')}</p>}<p className="font-bold" style={{ color: 'var(--sc)' }}>{formatDZD(unit, lang)}</p>
            <div className="mt-1 flex items-center gap-2"><button className="rounded-lg border p-1 dark:border-slate-600" aria-label="-" onClick={() => setQty(ln.productId, ln.variantId, ln.qty - 1)}><Minus size={14} /></button><b>{ln.qty}</b><button className="rounded-lg border p-1 dark:border-slate-600" aria-label="+" onClick={() => setQty(ln.productId, ln.variantId, ln.qty + 1)}><Plus size={14} /></button></div></div>
          <button aria-label="remove" className="text-red-600" onClick={() => remove(ln.productId, ln.variantId)}><Trash2 size={18} /></button></div>))}
      <div className="card flex items-center justify-between p-4"><b>{l('المجموع', 'Sous-total', 'Subtotal')}</b><b className="text-xl" style={{ color: 'var(--sc)' }}>{formatDZD(total, lang)}</b></div>
      <Link to={`${base}/checkout`} className="btn-store w-full">{l('إتمام الطلب', 'Commander', 'Checkout')}</Link></div>
  );
}
