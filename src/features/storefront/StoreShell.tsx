import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { Link, Outlet, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MessageCircle, Phone, ShoppingBag, Search } from 'lucide-react';
import { create } from 'zustand';
import { Facebook, Instagram } from '@/components/common/Brands';
import { storeBySlug } from '@/services/api';
import { useL } from '@/hooks/useL';
import { LangSwitch, ThemeToggle } from '@/components/common/Controls';
import { publicUrl, waLink } from '@/lib/format';
import type { CartLine, Store } from '@/types';

// ---------- cart (per store, stored in the visitor's browser only) ----------
const key = (id: string) => `sahel.cart.${id}`;
const read = (id: string): CartLine[] => { try { return JSON.parse(localStorage.getItem(key(id)) ?? '[]') as CartLine[]; } catch { return []; } };
interface CartState { storeId: string | null; lines: CartLine[]; load: (id: string) => void; add: (l: CartLine) => void; setQty: (p: string, v: string | null, q: number) => void; remove: (p: string, v: string | null) => void; clear: () => void }
export const useCart = create<CartState>((set, get) => {
  const persist = (lines: CartLine[]) => { const id = get().storeId; if (id) try { localStorage.setItem(key(id), JSON.stringify(lines)); } catch { /* storage unavailable */ } set({ lines }); };
  return {
    storeId: null, lines: [],
    load: (id) => set({ storeId: id, lines: read(id) }),
    add: (l) => { const ls = [...get().lines]; const i = ls.findIndex((x) => x.productId === l.productId && x.variantId === l.variantId); if (i >= 0) ls[i] = { ...ls[i]!, qty: Math.min(50, ls[i]!.qty + l.qty) }; else ls.push(l); persist(ls); },
    setQty: (p, v, q) => persist(get().lines.map((x) => (x.productId === p && x.variantId === v ? { ...x, qty: Math.max(1, Math.min(50, q)) } : x))),
    remove: (p, v) => persist(get().lines.filter((x) => !(x.productId === p && x.variantId === v))),
    clear: () => persist([]),
  };
});

// ---------- store context ----------
interface Ctx { store: Store; base: string }
const StoreCtx = createContext<Ctx | null>(null);
export const useStore = () => { const c = useContext(StoreCtx); if (!c) throw new Error('outside store'); return c; };

export function StoreProvider({ slug, base, children }: { slug: string; base: string; children: ReactNode }) {
  const q = useQuery({ queryKey: ['shop', slug], queryFn: () => storeBySlug(slug), staleTime: 60_000 });
  const load = useCart((s) => s.load);
  useEffect(() => { if (q.data) load(q.data.id); }, [q.data, load]);
  useEffect(() => { if (q.data) { document.title = q.data.seo_title || q.data.name; document.querySelector('meta[name="description"]')?.setAttribute('content', q.data.seo_description || q.data.description || q.data.name); } }, [q.data]);
  const v = useMemo(() => (q.data ? { store: q.data, base } : null), [q.data, base]);
  if (q.isLoading) return <div className="skeleton m-6 h-64" />;
  if (!v) return <NotFound />;
  return <StoreCtx.Provider value={v}>{children}</StoreCtx.Provider>;
}

function NotFound() {
  const { l } = useL();
  return <div className="grid min-h-screen place-items-center p-6 text-center"><div className="space-y-3"><ShoppingBag className="mx-auto text-brand" size={48} /><h1 className="text-xl font-bold">{l('هذا المتجر غير متاح', 'Cette boutique est indisponible', 'This store is unavailable')}</h1><Link to="/" className="btn-accent">Sahel</Link></div></div>;
}

export function StoreRoute() { const { slug = '' } = useParams(); return <StoreProvider slug={slug} base={`/store/${slug}`}><ShopLayout /></StoreProvider>; }

export function ShopLayout() {
  const { store, base } = useStore(); const { l } = useL(); const count = useCart((s) => s.lines.reduce((a, x) => a + x.qty, 0));
  const so = store.social ?? {};
  return (
    <div className="min-h-screen" style={{ ['--sc' as string]: store.primary_color }}>
      <header className="sticky top-0 z-30 bg-white/90 shadow-card backdrop-blur dark:bg-slate-900/90">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
          <Link to={base} className="flex items-center gap-2 font-extrabold">{store.logo_path ? <img src={publicUrl('store-assets', store.logo_path)} alt="" className="h-9 w-9 rounded-xl object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-xl text-white" style={{ background: 'var(--sc)' }}>{store.name[0]}</span>}<span className="truncate">{store.name}</span></Link>
          <Link to={`${base}?focus=search`} className="ms-auto text-ink dark:text-slate-100" aria-label="search"><Search size={20} /></Link>
          <LangSwitch /><ThemeToggle />
          <Link to={`${base}/cart`} className="relative grid h-10 w-10 place-items-center rounded-xl text-white shadow-card transition active:scale-90" style={{ background: 'var(--sc)' }} aria-label={l('السلة', 'Panier', 'Cart')}><ShoppingBag size={20} />{count > 0 && <span key={count} className="absolute -end-1 -top-1 grid h-5 min-w-5 animate-pop place-items-center rounded-full bg-ink px-1 text-[11px] text-white">{count}</span>}</Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl animate-fade-in px-4 py-5"><Outlet /></main>
      <footer className="mt-8 border-t bg-white p-6 text-sm dark:border-slate-700 dark:bg-slate-800"><div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4">
        <b>{store.name}</b>{store.contact_phone && <a href={`tel:${store.contact_phone}`} className="flex items-center gap-1" dir="ltr"><Phone size={14} />{store.contact_phone}</a>}{store.whatsapp && <a href={waLink(store.whatsapp)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1"><MessageCircle size={14} />WhatsApp</a>}
        {so.facebook && <a href={so.facebook} target="_blank" rel="noopener noreferrer" aria-label="Facebook"><Facebook size={16} /></a>}{so.instagram && <a href={so.instagram} target="_blank" rel="noopener noreferrer" aria-label="Instagram"><Instagram size={16} /></a>}
        <Link to={`${base}/track`} className="underline">{l('تتبع طلبي', 'Suivre ma commande', 'Track my order')}</Link>{(store.policies || store.terms) && <Link to={`${base}/policies`} className="underline">{l('السياسات والشروط', 'Politiques & conditions', 'Policies & terms')}</Link>}
        <span className="ms-auto text-xs text-muted">{l('بدعم من', 'Propulsé par', 'Powered by')} Sahel</span></div></footer>
    </div>
  );
}
