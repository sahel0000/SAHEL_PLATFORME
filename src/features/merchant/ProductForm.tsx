import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { addProductImage, adjustStock, categories, deleteProductImage, deleteVariant, merchantProducts, saveCategory, saveProduct, saveVariant, setProductImage } from '@/services/api';
import { useMerchantStore } from '@/hooks/useMerchantStore';
import { useL } from '@/hooks/useL';
import { publicUrl, slugify } from '@/lib/format';
import { uploadImage, removeImage } from '@/lib/upload';
import { ImagePicker, type PickedImage } from '@/components/common/ImagePicker';
import { errText, toast } from '@/stores/toast';
import { COLOR_NAMES, colorCss } from '@/lib/colors';

interface VRow { key: string; id?: string; color: string; size: string; extraName: string; extraValue: string; sku: string; price: string; stock: string; available: boolean }
const blankV = (): VRow => ({ key: crypto.randomUUID(), color: '', size: '', extraName: '', extraValue: '', sku: '', price: '', stock: '0', available: true });
const num = (s: string) => (s.trim() === '' ? null : Number(s));

export default function ProductForm() {
  const { id } = useParams(); const { l } = useL(); const nav = useNavigate(); const qc = useQueryClient();
  const { store } = useMerchantStore(); const sid = store!.id;
  const cats = useQuery({ queryKey: ['mcats', sid], queryFn: () => categories(sid) });
  const prods = useQuery({ queryKey: ['mproducts', sid], queryFn: () => merchantProducts(sid) });
  const existing = prods.data?.find((p) => p.id === id);
  const [f, setF] = useState({ title: '', description: '', video_url: '', price: '', sale: '', sku: '', stock: '0', track: true, low: '3', category: '', published: true, featured: false });
  const [imgs, setImgs] = useState<PickedImage[]>([]); const [vars, setVars] = useState<VRow[]>([]); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [newCat, setNewCat] = useState('');

  useEffect(() => {
    const p = existing; if (!p) return;
    setF({ title: p.title, description: p.description ?? '', video_url: p.video_url ?? '', price: String(p.price_dzd), sale: p.sale_price_dzd == null ? '' : String(p.sale_price_dzd), sku: p.sku ?? '', stock: String(p.stock), track: p.track_stock, low: String(p.low_stock_threshold), category: p.category_id ?? '', published: p.is_published, featured: p.is_featured });
    setImgs([...(p.product_images ?? [])].sort((a, b) => a.sort_order - b.sort_order).map((i) => ({ key: i.id, existingId: i.id, path: i.path, color: i.color ?? undefined, url: publicUrl('store-assets', i.path) })));
    setVars((p.product_variants ?? []).map((v) => { const { color = '', size = '', ...rest } = v.attributes; const [en = '', ev = ''] = Object.entries(rest)[0] ?? []; return { key: v.id, id: v.id, color, size, extraName: en, extraValue: String(ev), sku: v.sku ?? '', price: v.price_dzd == null ? '' : String(v.price_dzd), stock: String(v.stock), available: v.is_available }; }));
  }, [existing]);

  const colorList = [...new Set(vars.map((v) => v.color.trim()).filter(Boolean))];
  const set = (k: keyof typeof f) => (e: { target: { value: string; checked?: boolean; type?: string } }) => setF((s) => ({ ...s, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));
  const setV = (key: string, patch: Partial<VRow>) => setVars((vs) => vs.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  const attrs = (v: VRow) => ({ ...(v.color && { color: v.color.trim() }), ...(v.size && { size: v.size.trim() }), ...(v.extraName && v.extraValue && { [v.extraName.trim()]: v.extraValue.trim() }) });

  const addCat = async () => { if (newCat.trim().length < 2) return; try { await saveCategory({ store_id: sid, name: newCat.trim(), slug: slugify(newCat) || crypto.randomUUID().slice(0, 8), sort_order: (cats.data?.length ?? 0) + 1 }); setNewCat(''); void qc.invalidateQueries({ queryKey: ['mcats'] }); } catch (e) { toast.err(errText(e, l)); } };

  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr('');
    const price = Number(f.price); const sale = num(f.sale);
    if (f.title.trim().length < 2) return setErr(l('أدخل اسم المنتج', 'Titre requis', 'Title required'));
    if (!Number.isFinite(price) || price < 0 || f.price === '') return setErr(l('سعر غير صالح', 'Prix invalide', 'Invalid price'));
    if (sale != null && (!Number.isFinite(sale) || sale < 0 || sale > price)) return setErr(l('سعر التخفيض يجب ألا يتجاوز السعر العادي', 'Le prix soldé ne peut pas dépasser le prix normal', 'Sale price cannot exceed regular price'));
    for (const v of vars) { if (Object.keys(attrs(v)).length === 0) return setErr(l('كل خيار يحتاج لونًا أو مقاسًا أو خاصية', 'Chaque variante a besoin d\'un attribut', 'Each variant needs an attribute')); if (!Number.isInteger(Number(v.stock)) || Number(v.stock) < 0) return setErr(l('مخزون غير صالح', 'Stock invalide', 'Invalid stock')); }
    setBusy(true);
    try {
      const base = { store_id: sid, category_id: f.category || null, title: f.title.trim(), description: f.description.trim() || null, video_url: f.video_url.trim() || null, price_dzd: Math.round(price), sale_price_dzd: sale == null ? null : Math.round(sale), sku: f.sku.trim() || null, track_stock: f.track, low_stock_threshold: Number(f.low) || 3, is_published: f.published, is_featured: f.featured };
      const pid = await saveProduct(existing ? { id: existing.id, ...base } : { ...base, stock: Math.max(0, Math.round(Number(f.stock) || 0)) });
      if (existing && Number(f.stock) !== existing.stock && vars.length === 0) await adjustStock(pid, null, Number(f.stock) - existing.stock, 'manual edit');
      const keptV = new Set(vars.map((v) => v.id).filter(Boolean));
      for (const old of existing?.product_variants ?? []) if (!keptV.has(old.id)) await deleteVariant(old.id);
      for (const v of vars) await saveVariant({ ...(v.id ? { id: v.id } : {}), store_id: sid, product_id: pid, attributes: attrs(v), sku: v.sku.trim() || null, price_dzd: num(v.price), stock: Math.round(Number(v.stock) || 0), is_available: v.available });
      const keptI = new Set(imgs.map((i) => i.existingId).filter(Boolean));
      for (const old of existing?.product_images ?? []) if (!keptI.has(old.id)) { await deleteProductImage(old.id); void removeImage('store-assets', old.path); }
      for (const [i, im] of imgs.entries()) {
        const color = im.color?.trim() || null;
        if (im.file) await addProductImage({ store_id: sid, product_id: pid, path: await uploadImage('store-assets', sid, im.file), sort_order: i, color });
        else if (im.existingId) { const was = existing?.product_images?.find((x) => x.id === im.existingId); if (was && ((was.color ?? null) !== color || was.sort_order !== i)) await setProductImage(im.existingId, { color, sort_order: i }); }
      }
      void qc.invalidateQueries({ queryKey: ['mproducts'] }); toast.ok(l('تم الحفظ', 'Enregistré', 'Saved')); nav('/merchant/products');
    } catch (ex) { setErr(errText(ex, (a, fr, en) => l(a, fr, en))); } finally { setBusy(false); }
  };
  if (id && prods.isLoading) return <div className="skeleton h-64" />;
  if (id && !existing) return <p className="text-muted">{l('المنتج غير موجود', 'Produit introuvable', 'Product not found')}</p>;
  return (
    <form onSubmit={(e) => void submit(e)} className="card mx-auto max-w-3xl animate-fade-up space-y-4 p-5" noValidate>
      <h1 className="text-xl font-bold">{id ? l('تعديل المنتج', 'Modifier le produit', 'Edit product') : l('منتج جديد', 'Nouveau produit', 'New product')}</h1>
      <ImagePicker images={imgs} onChange={setImgs} max={10} colors={colorList} />
      {colorList.length === 0 && <p className="text-xs text-muted">{l('أضف خيارات بألوان أسفل الصفحة ثم اربط كل صورة بلونها: عند اختيار الزبون للون تظهر صوره فقط.', 'Ajoutez des variantes avec couleur plus bas, puis associez chaque photo à sa couleur : le client verra les photos de la couleur choisie.', 'Add color variants below, then tag each photo with its color: customers will see that color\'s photos.')}</p>}
      <input className="input" value={f.title} onChange={set('title')} placeholder={l('اسم المنتج', 'Titre', 'Title')} aria-label="title" />
      <textarea className="input min-h-28" value={f.description} onChange={set('description')} placeholder={l('الوصف', 'Description', 'Description')} aria-label="description" />
      <input className="input" dir="ltr" value={f.video_url} onChange={set('video_url')} placeholder={l('رابط فيديو (YouTube/MP4)', 'Lien vidéo (YouTube/MP4)', 'Video link (YouTube/MP4)')} aria-label="video" />
      <div className="grid gap-3 md:grid-cols-3">
        <input className="input" type="number" min={0} value={f.price} onChange={set('price')} placeholder={l('السعر (د.ج)', 'Prix (DA)', 'Price (DZD)')} aria-label="price" />
        <input className="input" type="number" min={0} value={f.sale} onChange={set('sale')} placeholder={l('سعر التخفيض', 'Prix soldé', 'Sale price')} aria-label="sale" />
        <input className="input" dir="ltr" value={f.sku} onChange={set('sku')} placeholder="SKU" aria-label="sku" />
        <select className="input" value={f.category} onChange={set('category')} aria-label="category"><option value="">{l('بدون فئة', 'Sans catégorie', 'No category')}</option>{cats.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <div className="flex gap-1 md:col-span-2"><input className="input" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder={l('فئة جديدة', 'Nouvelle catégorie', 'New category')} aria-label="new category" /><button type="button" className="btn-ghost" onClick={() => void addCat()} aria-label="add category"><Plus size={16} /></button></div>
        {vars.length === 0 && <input className="input" type="number" min={0} value={f.stock} onChange={set('stock')} placeholder={l('المخزون', 'Stock', 'Stock')} aria-label="stock" />}
        <input className="input" type="number" min={0} value={f.low} onChange={set('low')} placeholder={l('حد التنبيه', "Seuil d'alerte", 'Alert threshold')} aria-label="low stock" />
      </div>
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.track} onChange={set('track')} />{l('تتبع المخزون', 'Suivre le stock', 'Track stock')}</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.published} onChange={set('published')} />{l('منشور', 'Publié', 'Published')}</label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={f.featured} onChange={set('featured')} />{l('مميز', 'Mis en avant', 'Featured')}</label></div>
      <section className="space-y-2"><div className="flex items-center justify-between"><h2 className="font-bold">{l('الخيارات (لون / مقاس…)', 'Variantes (couleur / taille…)', 'Variants (color / size…)')}</h2>
        <button type="button" className="btn-ghost text-sm" onClick={() => setVars((v) => [...v, blankV()])}><Plus size={14} />{l('إضافة خيار', 'Ajouter', 'Add variant')}</button></div>
        {vars.map((v) => (
          <div key={v.key} className="grid animate-scale-in grid-cols-2 gap-2 rounded-xl border p-2 md:grid-cols-4 dark:border-slate-600">
            <div className="relative"><input className="input !ps-8" list="color-names" value={v.color} onChange={(e) => setV(v.key, { color: e.target.value })} placeholder={l('اللون', 'Couleur', 'Color')} aria-label="color" /><span aria-hidden className="absolute start-2 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full border border-black/20" style={{ background: colorCss(v.color) ?? 'transparent' }} /></div>
            <input className="input" value={v.size} onChange={(e) => setV(v.key, { size: e.target.value })} placeholder={l('المقاس', 'Taille', 'Size')} aria-label="size" />
            <input className="input" value={v.extraName} onChange={(e) => setV(v.key, { extraName: e.target.value })} placeholder={l('خاصية أخرى (مثل: السعة)', 'Autre (ex. capacité)', 'Other (e.g. storage)')} aria-label="attribute name" />
            <input className="input" value={v.extraValue} onChange={(e) => setV(v.key, { extraValue: e.target.value })} placeholder="128GB" aria-label="attribute value" />
            <input className="input" dir="ltr" value={v.sku} onChange={(e) => setV(v.key, { sku: e.target.value })} placeholder="SKU" aria-label="variant sku" />
            <input className="input" type="number" min={0} value={v.price} onChange={(e) => setV(v.key, { price: e.target.value })} placeholder={l('سعر خاص', 'Prix spécifique', 'Own price')} aria-label="variant price" />
            <input className="input" type="number" min={0} value={v.stock} onChange={(e) => setV(v.key, { stock: e.target.value })} placeholder={l('المخزون', 'Stock', 'Stock')} aria-label="variant stock" />
            <div className="flex items-center justify-between"><label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={v.available} onChange={(e) => setV(v.key, { available: e.target.checked })} />{l('متاح', 'Dispo', 'Available')}</label><button type="button" aria-label="remove variant" className="text-red-600" onClick={() => setVars((vs) => vs.filter((x) => x.key !== v.key))}><Trash2 size={16} /></button></div>
          </div>))}
        {vars.length > 0 && <p className="text-xs text-muted">{l('يتم وسم الخيار غير المتوفر (مخزون 0) تلقائيًا كنافد للزبون.', 'Une variante à stock 0 est automatiquement affichée en rupture.', 'A variant with 0 stock is shown as out of stock automatically.')}</p>}</section>
      <datalist id="color-names">{COLOR_NAMES.map((c) => <option key={c} value={c} />)}</datalist>
      {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
      <div className="flex gap-2"><button className="btn-accent" disabled={busy}>{busy ? '…' : l('حفظ', 'Enregistrer', 'Save')}</button><button type="button" className="btn-ghost" onClick={() => nav('/merchant/products')}>{l('إلغاء', 'Annuler', 'Cancel')}</button></div>
    </form>
  );
}
