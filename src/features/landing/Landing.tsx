import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BarChart3, Check, Globe, Link2, ShieldCheck, ShoppingBag, Smartphone, Sparkles, Truck, Zap } from 'lucide-react';
import { platformSettings } from '@/services/api';
import { useAuth } from '@/stores/auth';
import { useL } from '@/hooks/useL';
import { LangSwitch, ThemeToggle } from '@/components/common/Controls';
import { InstallButton } from '@/components/layout/InstallButton';
import { Reveal } from '@/components/common/Reveal';
import { Brand, Logo } from '@/components/common/Brand';
import { Swatches } from '@/components/common/ThemePicker';
import { useTitle } from '@/hooks/useTitle';

/** Abstract phone preview (decorative shapes only, no fake data). */
function PhoneMock() {
  return (
    <div aria-hidden className="relative mx-auto w-[250px] animate-float md:w-[290px]">
      <div className="absolute -inset-6 rounded-[3rem] bg-gradient-to-br from-brand/30 to-cyan-400/20 blur-2xl" />
      <div className="relative rounded-[2.6rem] border-[7px] border-ink bg-white p-3 shadow-glow dark:border-slate-600 dark:bg-slate-800">
        <div className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-gray-300 dark:bg-slate-600" />
        <div className="flex items-center gap-2"><Logo size={28} /><div className="h-3 w-20 rounded-full bg-gray-200 dark:bg-slate-600" /><div className="ms-auto h-7 w-7 rounded-full bg-gradient-to-br from-brand to-brand-dark" /></div>
        <div className="mt-3 h-24 rounded-2xl bg-gradient-to-br from-brand to-brand-dark" />
        <div className="mt-3 grid grid-cols-2 gap-2">{[0, 1, 2, 3].map((i) => <div key={i} className="animate-fade-up rounded-2xl bg-surface p-2 dark:bg-slate-700" style={{ animationDelay: `${300 + i * 120}ms` }}><div className="aspect-square rounded-xl bg-brand-light dark:bg-slate-600" /><div className="mt-2 h-2.5 w-3/4 rounded-full bg-gray-200 dark:bg-slate-500" /><div className="mt-1.5 h-2.5 w-1/2 rounded-full bg-brand/60" /></div>)}</div>
        <div className="mt-3 h-10 rounded-2xl bg-gradient-to-r from-brand to-brand-dark" />
      </div>
    </div>
  );
}

export default function Landing() {
  const { l } = useL(); const session = useAuth((s) => s.session); useTitle(l('أنشئ متجرك الإلكتروني في الجزائر', 'Créez votre boutique en ligne en Algérie', 'Create your online store in Algeria'));
  const ps = useQuery({ queryKey: ['platform-settings'], queryFn: platformSettings, staleTime: 300_000, retry: false });
  const price = Number(ps.data?.subscription_price_dzd ?? 500); const free = Number(ps.data?.free_product_limit ?? 3); const days = Number(ps.data?.subscription_days ?? 30);
  const cta = session ? '/merchant' : '/register';
  const features = [
    [ShoppingBag, l('متجرك الخاص', 'Votre boutique', 'Your own store'), l('رابط خاص ونطاق خاص وألوانك أنت.', 'Lien dédié, domaine perso et vos couleurs.', 'Dedicated link, custom domain and your colors.')],
    [Truck, l('توصيل لـ 69 ولاية', 'Livraison 69 wilayas', 'Delivery to 69 wilayas'), l('أنت تحدد سعر التوصيل لكل ولاية.', 'Vous fixez le tarif de chaque wilaya.', 'You set each wilaya rate.')],
    [Zap, l('طلبات بدون حساب', 'Commande sans compte', 'Guest checkout'), l('الزبون يطلب بدون بريد أو تسجيل.', 'Le client commande sans e-mail ni inscription.', 'Customers order with no email or sign-up.')],
    [BarChart3, l('إحصائيات حقيقية', 'Vraies statistiques', 'Real analytics'), l('مبيعات، أكثر مبيعًا، وتصدير Excel.', 'Ventes, best-sellers et export Excel.', 'Sales, best-sellers and Excel export.')],
    [ShieldCheck, l('بياناتك محمية', 'Données protégées', 'Protected data'), l('لا أحد يصل إلى بيانات متجرك غيرك.', 'Personne d’autre n’accède à vos données.', 'Nobody else can reach your data.')],
    [Smartphone, l('تطبيق على هاتفك', 'Appli sur votre téléphone', 'App on your phone'), l('ثبّته وأدر متجرك من الجوال.', 'Installez-la et gérez votre boutique.', 'Install it and run your store from your phone.')],
  ] as const;
  return (
    <div className="overflow-x-hidden">
      <header className="sticky top-0 z-40 border-b border-black/5 bg-white/70 backdrop-blur-xl dark:border-white/10 dark:bg-slate-900/70">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3"><Brand size={40} />
          <div className="ms-auto flex items-center gap-2"><InstallButton /><div className="hidden md:block"><Swatches /></div><LangSwitch /><ThemeToggle /><Link to={session ? '/merchant' : '/login'} className="btn-ghost hidden min-h-[40px] px-4 text-sm md:inline-flex">{session ? l('لوحتي', 'Mon espace', 'Dashboard') : l('دخول', 'Connexion', 'Sign in')}</Link></div></div></header>

      <section className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pb-16 pt-10 md:grid-cols-[1.1fr_.9fr] md:pt-20">
        <div aria-hidden className="absolute -top-10 end-0 h-72 w-72 animate-float rounded-full bg-brand/25 blur-3xl" /><div aria-hidden className="absolute bottom-0 start-0 h-60 w-60 animate-float-slow rounded-full bg-cyan-400/20 blur-3xl" />
        <div className="relative space-y-6">
          <span className="chip animate-fade-up"><Sparkles size={14} aria-hidden />{l('منصة المتاجر الإلكترونية للجزائر', 'La plateforme de boutiques en ligne pour l’Algérie', 'The online-store platform for Algeria')}</span>
          <h1 className="animate-fade-up text-4xl font-black leading-[1.15] md:text-6xl" style={{ animationDelay: '80ms' }}>{l('متجرك الإلكتروني', 'Votre boutique en ligne', 'Your online store')} <span className="bg-gradient-to-r from-brand to-brand-dark bg-clip-text text-transparent">{l('جاهز في دقائق', 'prête en minutes', 'ready in minutes')}</span></h1>
          <p className="animate-fade-up text-lg text-muted" style={{ animationDelay: '160ms' }}>{l(`ابدأ مجانًا بـ ${free} منتجات، استقبل الطلبات وأدر التوصيل لكل الولايات. الزبون يدفع لك مباشرة.`, `Démarrez gratuitement avec ${free} produits, recevez des commandes et gérez la livraison partout. Le client vous paie directement.`, `Start free with ${free} products, take orders and manage delivery everywhere. Customers pay you directly.`)}</p>
          <div className="flex animate-fade-up flex-wrap gap-3" style={{ animationDelay: '240ms' }}><Link to={cta} className="btn-accent px-7 py-3.5 text-lg">{l('أنشئ متجرك مجانًا', 'Créer ma boutique gratuitement', 'Create my store free')}<ArrowRight size={20} className="rtl:rotate-180" aria-hidden /></Link><a href="#pricing" className="btn-ghost px-7 py-3.5 text-lg">{l('الأسعار', 'Tarifs', 'Pricing')}</a></div>
          <div className="animate-fade-up md:hidden" style={{ animationDelay: '300ms' }}><p className="mb-2 text-sm font-bold">{l('اختر لونك 👇', 'Choisissez votre couleur 👇', 'Pick your color 👇')}</p><Swatches big /></div></div>
        <div className="relative hidden md:block"><PhoneMock /></div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10"><div className="grid gap-4 md:grid-cols-3">{features.map(([Icon, t, d], i) => <Reveal key={t} delay={i * 70}><div className="card group h-full space-y-3 p-6 transition duration-300 hover:-translate-y-1.5 hover:shadow-glow"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand to-brand-dark text-white transition group-hover:rotate-6"><Icon size={24} aria-hidden /></span><h3 className="text-lg font-bold">{t}</h3><p className="text-muted">{d}</p></div></Reveal>)}</div></section>

      <section className="mx-auto max-w-6xl px-4 py-10"><Reveal><h2 className="mb-8 text-center text-3xl font-black">{l('كيف تبدأ؟', 'Comment démarrer ?', 'How to start')}</h2></Reveal>
        <ol className="grid gap-4 md:grid-cols-4">{[[l('سجّل حسابك', 'Créez un compte', 'Sign up'), Zap], [l('أنشئ متجرك', 'Créez la boutique', 'Create the store'), ShoppingBag], [l('أضف منتجاتك', 'Ajoutez vos produits', 'Add products'), Truck], [l('شارك الرابط', 'Partagez le lien', 'Share the link'), Link2]].map(([s, Icon], i) => <Reveal key={String(s)} delay={i * 90}><li className="card relative flex h-full flex-col items-center gap-3 p-6 text-center"><span className="absolute -top-3 grid h-8 w-8 place-items-center rounded-full bg-brand text-sm font-black text-white">{i + 1}</span>{(() => { const I = Icon as typeof Zap; return <I className="text-brand" size={30} aria-hidden />; })()}<b>{String(s)}</b></li></Reveal>)}</ol></section>

      <section id="pricing" className="mx-auto max-w-4xl px-4 py-10"><Reveal><h2 className="mb-8 text-center text-3xl font-black">{l('أسعار بسيطة وواضحة', 'Des tarifs simples', 'Simple pricing')}</h2></Reveal>
        <div className="grid gap-5 md:grid-cols-2">
          <Reveal><div className="card h-full space-y-4 p-7"><h3 className="text-xl font-bold">{l('مجاني', 'Gratuit', 'Free')}</h3><p className="text-5xl font-black">0 <span className="text-base font-normal text-muted">{l('د.ج', 'DA', 'DZD')}</span></p>
            <ul className="space-y-2">{[l(`حتى ${free} منتجات`, `Jusqu'à ${free} produits`, `Up to ${free} products`), l('طلبات غير محدودة', 'Commandes illimitées', 'Unlimited orders'), l('متجر ولوحة كاملة', 'Boutique + tableau de bord', 'Store + full dashboard')].map((x) => <li key={x} className="flex gap-2"><Check size={18} className="text-emerald-500" aria-hidden />{x}</li>)}</ul><Link to={cta} className="btn-ghost w-full">{l('ابدأ مجانًا', 'Commencer', 'Start free')}</Link></div></Reveal>
          <Reveal delay={100}><div className="card relative h-full space-y-4 p-7 ring-2 ring-brand shadow-glow"><span className="absolute -top-3 start-6 rounded-full bg-gradient-to-r from-brand to-brand-dark px-3 py-1 text-xs font-bold text-white">{l('الأكثر طلبًا', 'Populaire', 'Popular')}</span><h3 className="text-xl font-bold">Pro</h3><p className="text-5xl font-black">{price} <span className="text-base font-normal text-muted">{l('د.ج', 'DA', 'DZD')} / {days} {l('يومًا', 'jours', 'days')}</span></p>
            <ul className="space-y-2">{[l('منتجات غير محدودة', 'Produits illimités', 'Unlimited products'), l('نطاق خاص', 'Domaine personnalisé', 'Custom domain'), l('فريق وصلاحيات', 'Équipe & permissions', 'Team & permissions')].map((x) => <li key={x} className="flex gap-2"><Check size={18} className="text-emerald-500" aria-hidden />{x}</li>)}</ul><Link to={cta} className="btn-accent w-full">{l('ابدأ الآن', 'Commencer', 'Get started')}</Link></div></Reveal></div>
        <p className="mt-5 text-center text-sm text-muted"><Globe className="me-1 inline" size={14} aria-hidden />{l('الدفع للمنصة يدوي (بريدي موب / CCP / RIP) ويُفعَّل بعد موافقة الإدارة.', 'Paiement manuel (BaridiMob / CCP / RIP), activé après validation.', 'Manual payment (BaridiMob / CCP / RIP), activated after approval.')}</p></section>

      <Reveal><section className="mx-auto my-10 max-w-4xl px-4"><div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand to-brand-dark p-8 text-center text-white shadow-glow md:p-12"><div aria-hidden className="absolute -end-10 -top-10 h-40 w-40 animate-float rounded-full bg-white/15" />
        <Logo size={64} className="mx-auto mb-4" /><h2 className="text-3xl font-black">{l('جاهز لتفتح متجرك؟', 'Prêt à ouvrir votre boutique ?', 'Ready to open your store?')}</h2><Link to={cta} className="btn mt-5 bg-white px-8 py-3.5 text-lg text-brand-dark shadow-soft hover:bg-brand-light">{l('ابدأ مجانًا', 'Commencer gratuitement', 'Start for free')}</Link></div></section></Reveal>
      <footer className="border-t px-4 py-6 text-center text-sm text-muted dark:border-slate-700"> Sahel — {l('منصة المتاجر الإلكترونية للجزائر', 'Boutiques en ligne pour l’Algérie', 'Online stores for Algeria')}</footer>
    </div>
  );
}
