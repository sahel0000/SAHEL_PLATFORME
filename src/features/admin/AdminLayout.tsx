import { NavLink, Outlet } from 'react-router-dom';
import { useL } from '@/hooks/useL';
import { HeaderMenu, type MenuItem } from '@/components/common/HeaderMenu';
import { Brand } from '@/components/common/Brand';
import { Store as StoreIcon } from 'lucide-react';

export function AdminLayout() {
  const { l } = useL();
  const menuItems: MenuItem[] = [{ to: '/merchant', icon: StoreIcon, label: l('لوحة التاجر', 'Espace marchand', 'Merchant') }];
  const links: [string, [string, string, string]][] = [['', ['نظرة عامة', 'Aperçu', 'Overview']], ['merchants', ['التجار', 'Commerçants', 'Merchants']], ['stores', ['المتاجر', 'Boutiques', 'Stores']], ['payments', ['المدفوعات', 'Paiements', 'Payments']], ['subscriptions', ['الاشتراكات', 'Abonnements', 'Subscriptions']], ['reviews', ['تقييمات مبلّغ عنها', 'Avis signalés', 'Reported reviews']], ['settings', ['إعدادات المنصة', 'Paramètres', 'Settings']], ['audit', ['سجل العمليات', 'Audit', 'Audit log']]];
  return (
    <div className="min-h-screen p-3 sm:p-4"><div className="mx-auto mb-4 flex max-w-6xl items-center gap-2"><Brand size={38} /><span className="chip">Super Admin</span><div className="ms-auto"><HeaderMenu items={menuItems} /></div></div>
      <div className="mx-auto grid max-w-6xl gap-4 md:grid-cols-[210px_1fr]"><nav aria-label="Admin" className="card flex gap-1 self-start overflow-x-auto p-2 md:flex-col">{links.map(([to, lb]) => <NavLink key={to} to={`/admin/${to}`} end={to === ''} className={({ isActive }) => `shrink-0 rounded-xl px-3 py-2 text-sm transition ${isActive ? 'bg-gradient-to-r from-brand to-brand-dark text-white' : 'hover:bg-brand-light dark:hover:bg-slate-700'}`}>{l(...lb)}</NavLink>)}</nav>
        <div className="min-w-0 animate-fade-in"><Outlet /></div></div></div>
  );
}
