import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Eye, EyeOff, Link2, Lock, Pencil, Plus, Trash2 } from 'lucide-react';
import { categories, deleteProduct, merchantProducts, saveProduct, saveVariant } from '@/services/api';
import { useMerchantStore, FREE_LIMIT } from '@/hooks/useMerchantStore';
import { useL } from '@/hooks/useL';
import { formatDZD, publicUrl } from '@/lib/format';
import { errText, toast } from '@/stores/toast';
import { useTitle } from '@/hooks/useTitle';
import type { Product } from '@/types';

export default function Products() {
  const { l, lang } = useL(); useTitle(l('المنتجات', 'Produits', 'Products'));
  const { store, plan, can } = useMerchantStore(); const qc = useQueryClient(); const sid = store!.id;
  const [q, setQ] = useState(''); const [cat, setCat] = useState(''); const [pub, setPub] = useState('');
  const list = useQuery({ queryKey: ['mproducts', sid], queryFn: () => merchantProducts(sid) });
  const cats = useQuery({ queryKey: ['mcats', sid], queryFn: () => categories(sid) });
  const refresh = () => void qc.invalidateQueries({ queryKey: ['mproducts'] });
  const total = list.data?.length ?? 0; const paid = plan === 'active'; const atLimit = !paid && total >= FREE_LIMIT;
  const toggle = useMutation({ mutationFn: (p: Product) => saveProduct({ id: p.id, store_id: sid, is_published: !p.is_published }), onSuccess: refresh, onError: (e) => toast.err(errText(e, l)) });
  const del = useMutation({ mutationFn: (id: string) => deleteProduct(id), onSuccess: () => { refresh(); toast.ok(l('تم الحذف', 'Supprimé', 'Deleted')); }, onError: (e) => toast.err(errText(e, l)) });
  const dup = useMutation({
    mutationFn: async (p: Product) => {
      const id = await saveProduct({ store_id: sid, category_id: p.category_id, title: `${p.title} (copy)`, description: p.description, price_dzd: p.price_dzd, sale_price_dzd: p.sale_price_dzd, track_stock: p.track_stock, stock: p.stock, low_stock_threshold: p.low_stock_threshold, is_published: false });
      for (const v of p.product_variants ?? []) await saveVariant({ store_id: sid, product_id: id, attributes: v.attributes, price_dzd: v.price_dzd, stock: v.stock, is_available: v.is_available });
    },
    onSuccess: () => { refresh(); toast.ok(l('تم النسخ (غير منشور)', 'Dupliqué (non publié)', 'Duplicated (unpublished)')); }, onError: (e) => toast.err(errText(e, l)),
  });
  const copyLink = async (p: Product) => { const url = `${location.origin}/store/${store!.slug}/product/${p.id}`; try { await navigator.clipboard.writeText(url); toast.ok(l('تم نسخ رابط المنتج', 'Lien du produit copié', 'Product link copied')); } catch { prompt(l('انسخ الرابط', 'Copiez le lien', 'Copy the link'), url); } };
  const rows = (list.data ?? []).filter((p) => (!q || p.title.toLowerCase().includes(q.toLowerCase()) || (p.sku ?? '').toLowerCase().includes(q.toLowerCase())) && (!cat || p.category_id === cat) && (!pub || String(p.is_published) === pub));
  const AddBtn = () => atLimit ? <Link to="/merchant/plan" className="btn-ghost text-sm"><Lock size={16} aria-hidden />{l('رقّ الاشتراك لإضافة المزيد', 'Passez au payant pour en ajouter', 'Upgrade to add more')}</Link>
    : <Link to="/merchant/products/new" className="btn-accent text-sm"><Plus size={16} aria-hidden />{l('منتج جديد', 'Nouveau produit', 'New product')}</Link>;
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h1 className="text-xl font-bold">{l('المنتجات', 'Produits', 'Products')} <span className="text-sm text-muted">{paid ? total : `${total}/${FREE_LIMIT}`}</span></h1>{can('products.manage') && <AddBtn />}</div>
      {!paid && <div className="card flex flex-wrap items-center gap-3 border-s-4 border-brand p-3 text-sm"><span className="flex-1">{l(`الخطة المجانية: حتى ${FREE_LIMIT} منتجات. للمزيد: 500 د.ج / شهر.`, `Plan gratuit : jusqu'à ${FREE_LIMIT} produits. Au-delà : 500 DA / mois.`, `Free plan: up to ${FREE_LIMIT} products. Beyond: 500 DZD / month.`)}{plan === 'expired' && ` ${l('انتهى اشتراكك: المنتجات بعد الثالث مخفية عن الزبائن.', "Abonnement expiré : les produits au-delà du 3e sont masqués.", 'Plan expired: products beyond the 3rd are hidden from customers.')}`}</span><Link to="/merchant/plan" className="btn-accent text-sm">{l('الاشتراك', 'Abonnement', 'Plans')}</Link></div>}
      <div className="flex flex-wrap gap-2"><input className="input max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} placeholder={l('بحث بالاسم أو SKU', 'Nom ou SKU', 'Name or SKU')} aria-label="search" />
        <select className="input max-w-[180px]" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="category"><option value="">{l('كل الفئات', 'Toutes catégories', 'All categories')}</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="input max-w-[160px]" value={pub} onChange={(e) => setPub(e.target.value)} aria-label="status"><option value="">{l('كل الحالات', 'Tous statuts', 'All')}</option><option value="true">{l('منشور', 'Publié', 'Published')}</option><option value="false">{l('مخفي', 'Masqué', 'Hidden')}</option></select></div>
      {list.isLoading && <div className="skeleton h-40" />}
      {list.data && rows.length === 0 && <div className="card p-10 text-center text-muted">{l('لا توجد منتجات. أضف أول منتج لك!', 'Aucun produit. Ajoutez le premier !', 'No products yet. Add your first one!')}</div>}
      <ul className="grid gap-3 md:grid-cols-2">{rows.map((p, i) => {
        const img = [...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order)[0]; const nv = p.product_variants?.length ?? 0;
        return (
          <li key={p.id} className="card flex animate-fade-up gap-3 p-3" style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
            <div className="h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-gray-100 dark:bg-slate-700">{img && <img src={publicUrl('store-assets', img.path)} alt="" loading="lazy" className="h-full w-full object-cover" />}</div>
            <div className="min-w-0 flex-1 space-y-1"><p className="truncate font-semibold">{p.title}</p>
              <p className="text-sm"><b className="text-brand-dark">{formatDZD(p.sale_price_dzd ?? p.price_dzd, lang)}</b>{p.sale_price_dzd != null && <s className="ms-2 text-muted">{formatDZD(p.price_dzd, lang)}</s>}</p>
              <p className="text-xs text-muted">{nv ? l(`${nv} خيارات`, `${nv} variantes`, `${nv} variants`) : p.track_stock ? l(`المخزون: ${p.stock}`, `Stock : ${p.stock}`, `Stock: ${p.stock}`) : ''} {p.is_featured && '★'}</p>
              {can('products.manage') && <div className="flex flex-wrap gap-1">
                <Link to={`/merchant/products/${p.id}`} className="btn-ghost px-2 py-1 text-xs" aria-label="edit"><Pencil size={14} /></Link>
                <button className="btn-ghost px-2 py-1 text-xs" title={l('نسخ رابط المنتج', 'Copier le lien', 'Copy product link')} aria-label="copy link" onClick={() => void copyLink(p)}><Link2 size={14} /></button>
                <button className="btn-ghost px-2 py-1 text-xs" disabled={atLimit} title={l('نسخ', 'Dupliquer', 'Duplicate')} aria-label="duplicate" onClick={() => dup.mutate(p)}><Copy size={14} /></button>
                <button className="btn-ghost px-2 py-1 text-xs" aria-label="publish" onClick={() => toggle.mutate(p)}>{p.is_published ? <Eye size={14} /> : <EyeOff size={14} />}</button>
                <button className="btn-ghost px-2 py-1 text-xs text-red-600" aria-label="delete" onClick={() => { if (confirm(l('حذف المنتج؟', 'Supprimer le produit ?', 'Delete product?'))) del.mutate(p.id); }}><Trash2 size={14} /></button></div>}</div>
          </li>);
      })}</ul>
    </section>
  );
}
