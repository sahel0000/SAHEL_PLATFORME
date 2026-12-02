import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PartyPopper, Rocket } from 'lucide-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { requestStore } from '@/services/api';
import { useL } from '@/hooks/useL';
import { PHONE_RE, slugify } from '@/lib/format';
import { errText, toast } from '@/stores/toast';
import { useMerchant } from '@/stores/merchant';
import { StoreLinkCard } from './StoreLinks';
import { Confetti } from '@/components/common/Motion';
import { Brand } from '@/components/common/Brand';
import { Swatches } from '@/components/common/ThemePicker';

export default function Onboarding() {
  const { l } = useL(); const qc = useQueryClient(); const setStore = useMerchant((s) => s.setStore);
  const [name, setName] = useState(''); const [slug, setSlug] = useState(''); const [phone, setPhone] = useState(''); const [touched, setTouched] = useState(false); const [err, setErr] = useState(''); const [created, setCreated] = useState<{ id: string; slug: string; name: string } | null>(null);
  const m = useMutation({ mutationFn: () => requestStore(name.trim(), slug, phone.replace(/\s/g, '')), onSuccess: (id) => { setStore(id); setCreated({ id, slug, name: name.trim() }); toast.ok(l('تم إنشاء متجرك!', 'Votre boutique est créée !', 'Your store is live!')); }, onError: (e) => setErr(errText(e, l)) });
  const submit = (e: FormEvent) => {
    e.preventDefault(); setErr('');
    if (name.trim().length < 2) return setErr(l('أدخل اسم المتجر', 'Nom de la boutique requis', 'Store name required'));
    if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slug)) return setErr(l('الرابط: حروف لاتينية وأرقام وشرطات (3 أحرف على الأقل)', 'Lien : lettres, chiffres, tirets (3 min.)', 'URL: letters, numbers, dashes (3+ chars)'));
    if (phone && !PHONE_RE.test(phone.replace(/\s/g, ''))) return setErr(l('رقم هاتف غير صالح', 'Téléphone invalide', 'Invalid phone'));
    m.mutate();
  };
  if (created) return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-8"><Confetti />
      <div className="card animate-scale-in space-y-2 p-6 text-center"><PartyPopper className="mx-auto animate-float text-brand" size={56} aria-hidden /><h1 className="text-2xl font-black">{l('مبروك! متجرك جاهز 🎉', 'Félicitations ! Votre boutique est en ligne 🎉', 'Congratulations! Your store is live 🎉')}</h1>
        <p className="text-sm text-muted">{l('هذه روابطك — شارك رابط المتجر مع زبائنك، وادخل إلى لوحتك لإضافة منتجاتك.', 'Voici vos liens : partagez la boutique et ouvrez votre tableau de bord pour ajouter vos produits.', 'Here are your links: share your store and open your dashboard to add products.')}</p></div>
      <StoreLinkCard slug={created.slug} name={created.name} highlight />
      <div className="card space-y-2 p-4"><p className="text-sm font-bold">{l('اختر لون تطبيقك', 'Choisissez la couleur de votre application', 'Pick your app color')}</p><Swatches /></div>
      <a href="/merchant/products/new" className="btn-accent w-full py-3 text-lg"><Rocket size={20} aria-hidden />{l('أضف أول منتج', 'Ajouter mon premier produit', 'Add my first product')}</a>
      <Link to="/merchant" onClick={() => { void qc.invalidateQueries(); setCreated(null); }} className="btn-ghost w-full">{l('الذهاب إلى لوحة التحكم', 'Aller au tableau de bord', 'Go to dashboard')}</Link></div>);
  return (
    <form onSubmit={submit} className="card mx-auto my-8 max-w-lg animate-fade-up space-y-4 p-6">
      <Brand />
      <h1 className="text-xl font-bold">{l('أنشئ متجرك', 'Créez votre boutique', 'Create your store')}</h1>
      <p className="rounded-xl bg-brand-light p-3 text-sm text-ink">{l('ابدأ مجانًا بـ 3 منتجات. للمزيد من المنتجات: 500 د.ج / شهر.', 'Démarrez gratuitement avec 3 produits. Au-delà : 500 DA / mois.', 'Start free with 3 products. Beyond that: 500 DZD / month.')}</p>
      <input className="input" value={name} onChange={(e) => { setName(e.target.value); if (!touched) setSlug(slugify(e.target.value)); }} placeholder={l('اسم المتجر', 'Nom de la boutique', 'Store name')} aria-label="name" />
      <label className="block text-sm">{l('رابط المتجر', 'Lien de la boutique', 'Store URL')}
        <div className="mt-1 flex items-center gap-1" dir="ltr"><span className="text-muted">/store/</span><input className="input" value={slug} onChange={(e) => { setTouched(true); setSlug(slugify(e.target.value)); }} aria-label="slug" /></div></label>
      <input className="input" dir="ltr" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={l('هاتف المتجر (اختياري)', 'Téléphone (optionnel)', 'Store phone (optional)')} aria-label="phone" />
      {err && <p role="alert" className="text-sm text-red-600">{err}</p>}
      <button className="btn-accent w-full" disabled={m.isPending}>{l('إنشاء المتجر', 'Créer la boutique', 'Create store')}</button>
    </form>
  );
}
