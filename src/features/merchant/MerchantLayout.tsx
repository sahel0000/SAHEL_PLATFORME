import { NavLink, Outlet, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Bell, Box, ClipboardList, Menu, Settings, Tag, Truck, Users, X, Star, Crown, Store as StoreIcon, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '@/stores/auth';
import { unreadCount } from '@/services/api';
import { useMerchantStore } from '@/hooks/useMerchantStore';
import { useL } from '@/hooks/useL';
import { HeaderMenu, type MenuItem } from '@/components/common/HeaderMenu';
import { Brand } from '@/components/common/Brand';
import { UpdatePrompt } from '@/components/layout/UpdatePrompt';

export function MerchantLayout() {
  const { l } = useL();  const uid = useAuth((s) => s.session!.user.id); const isAdmin = useAuth((s) => s.isSuperAdmin);
  const { stores, store, setStore, can, plan } = useMerchantStore(); const [open, setOpen] = useState(false);
  const unread = useQuery({ queryKey: ['notif-count', uid], queryFn: unreadCount, refetchInterval: 60_000 });
  const all = [
    { to: '/merchant', end: true, icon: BarChart3, label: l('نظرة عامة', 'Aperçu', 'Overview'), perm: 'analytics.view' },
    { to: '/merchant/products', icon: Box, label: l('المنتجات', 'Produits', 'Products'), perm: 'products.manage' },
    { to: '/merchant/orders', icon: ClipboardList, label: l('الطلبات', 'Commandes', 'Orders'), perm: 'orders.view' },
    { to: '/merchant/delivery', icon: Truck, label: l('التوصيل', 'Livraison', 'Delivery'), perm: 'delivery.manage' },
    { to: '/merchant/coupons', icon: Tag, label: l('الكوبونات', 'Coupons', 'Coupons'), perm: 'coupons.manage' },
    { to: '/merchant/reviews', icon: Star, label: l('التقييمات', 'Avis', 'Reviews'), perm: 'reviews.moderate' },
    { to: '/merchant/staff', icon: Users, label: l('الفريق', 'Équipe', 'Team'), perm: 'staff.manage' },
    { to: '/merchant/plan', icon: Crown, label: l('الاشتراك', 'Abonnement', 'Plan'), perm: 'staff.manage' },
    { to: '/merchant/settings', icon: Settings, label: l('الإعدادات', 'Réglages', 'Settings'), perm: 'settings.manage' },
  ];
  const allowed = store ? all.filter((x) => x.perm === 'staff.manage' ? store.isOwner : can(x.perm)) : [];
  const nav = allowed.filter((x) => x.to !== '/merchant/settings');
  const menuItems: MenuItem[] = [
    ...(allowed.some((x) => x.to === '/merchant/settings') ? [{ to: '/merchant/settings', icon: Settings, label: l('الإعدادات', 'Réglages', 'Settings') }] : []),
    ...(isAdmin ? [{ to: '/admin', icon: ShieldCheck, label: l('لوحة المشرف', 'Super Admin', 'Super Admin') }] : []),
  ];
  const mobile = nav.slice(0, 4);
  const Item = ({ to, end, icon: Icon, label }: (typeof all)[number]) => (
    <NavLink to={to} end={end} onClick={() => setOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${isActive ? 'bg-gradient-to-r from-brand to-brand-dark text-white shadow-glow' : 'hover:bg-brand-light dark:hover:bg-slate-700'}`}><Icon size={18} aria-hidden />{label}</NavLink>
  );
  return (
    <div className="min-h-screen md:grid md:grid-cols-[250px_1fr]">
      <aside className={`fixed inset-y-0 start-0 z-40 w-64 space-y-2 overflow-y-auto bg-white p-4 shadow-card transition-transform dark:bg-slate-800 md:sticky md:top-0 md:h-screen md:w-auto md:shadow-none ${open ? 'translate-x-0' : 'max-md:ltr:-translate-x-full max-md:rtl:translate-x-full'}`}>
        <div className="flex items-center justify-between"><Brand size={38} /><button className="md:hidden" onClick={() => setOpen(false)} aria-label="close"><X /></button></div>
        {stores.length > 1 && <select className="input" value={store?.id} onChange={(e) => setStore(e.target.value)} aria-label="store">{stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>}
        {store && <Link to={`/store/${store.slug}`} target="_blank" className="btn-ghost w-full text-sm"><StoreIcon size={16} aria-hidden />{l('عرض المتجر', 'Voir la boutique', 'View store')}</Link>}
        <nav className="space-y-1" aria-label="Merchant">{nav.map((n) => <Item key={n.to} {...n} />)}</nav>
      </aside>
      {open && <button aria-label="close" className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={() => setOpen(false)} />}
      <div className="min-w-0 pb-24 md:pb-0">
        <header className="sticky top-0 z-20 flex items-center gap-2 bg-surface/80 px-3 py-2.5 backdrop-blur dark:bg-slate-900/80 sm:px-4 sm:py-3">
          <button className="grid h-10 w-10 shrink-0 place-items-center md:hidden" onClick={() => setOpen(true)} aria-label="menu"><Menu /></button>
          <h2 className="min-w-0 truncate font-bold">{store?.name}</h2>
          {plan !== 'active' && <Link to="/merchant/plan" className="shrink-0 whitespace-nowrap rounded-full bg-brand-light px-2 py-0.5 text-[11px] font-semibold text-brand-dark sm:text-xs">{plan === 'free' ? l('مجاني · 3 منتجات', 'Gratuit · 3 produits', 'Free · 3 products') : plan === 'expired' ? l('انتهى الاشتراك', 'Expiré', 'Expired') : plan}</Link>}
          <div className="ms-auto flex shrink-0 items-center gap-2">
            <Link to="/merchant/notifications" className="relative grid h-10 w-10 place-items-center rounded-xl bg-white shadow-card dark:bg-slate-800" aria-label="notifications"><Bell size={18} />{!!unread.data && <span className="absolute -end-1 -top-1 grid h-4 min-w-4 animate-pop place-items-center rounded-full bg-brand-dark px-1 text-[10px] text-white">{unread.data > 9 ? '9+' : unread.data}</span>}</Link>
            <HeaderMenu items={menuItems} />
          </div>
        </header>
        <main className="animate-fade-in p-4 md:p-6"><Outlet /></main>
      </div>
      <nav className="fixed inset-x-3 z-30 flex justify-between gap-1 rounded-[1.75rem] bg-white/95 p-2 shadow-glow ring-1 ring-black/5 backdrop-blur-xl md:hidden dark:bg-slate-800/95" style={{ bottom: 'calc(env(safe-area-inset-bottom) + .75rem)' }} aria-label="Mobile">
        {mobile.map(({ to, end, icon: Icon, label }) => (
          <NavLink key={to} to={to} end={end} className={({ isActive }) => `relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-2xl px-1 py-2 text-[11px] transition active:scale-90 ${isActive ? 'font-bold text-brand-dark' : 'text-muted'}`}>
            {({ isActive }) => <><span className={`grid h-9 w-9 place-items-center rounded-2xl transition-all duration-300 ${isActive ? '-translate-y-2 scale-110 bg-gradient-to-br from-brand to-brand-dark text-white shadow-glow' : ''}`}><Icon size={20} aria-hidden /></span><span className="w-full truncate text-center">{label}</span></>}
          </NavLink>))}
        <button onClick={() => setOpen(true)} className="flex min-w-0 flex-1 flex-col items-center gap-0.5 px-1 py-2 text-[11px] text-muted"><span className="grid h-9 w-9 place-items-center"><Menu size={20} /></span><span className="w-full truncate text-center">{l('المزيد', 'Plus', 'More')}</span></button>
      </nav>
      <UpdatePrompt />
    </div>
  );
}
