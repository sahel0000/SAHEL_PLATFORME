import { Check, Download, Languages, LogOut, Moon, MoreVertical, Palette, Sun, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import i18n, { applyLang, applyTheme, LANGS, type Lang } from '@/i18n';
import { supabase } from '@/lib/supabase';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import { useL } from '@/hooks/useL';
import { Swatches } from '@/components/common/ThemePicker';

export interface MenuItem { to: string; icon: LucideIcon; label: string }

const row = 'flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition hover:bg-brand-light active:scale-[.98] dark:hover:bg-slate-700';

/**
 * One "⋮" button that holds every secondary control:
 * install, language, color, dark mode, extra links (e.g. settings) and logout.
 * Keeps the header clean on phones.
 */
export function HeaderMenu({ items = [] }: { items?: MenuItem[] }) {
  const { l, lang } = useL();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { canPrompt, showManualHelp, installed, install, suppressed } = useInstallPrompt();
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => { setOpen(false); setHelp(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', out); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('keydown', esc); };
  }, [open]);

  const toggleDark = () => { const v = !dark; setDark(v); applyTheme(v); };
  const logout = async () => {
    if (!window.confirm(l('هل تريد تسجيل الخروج؟', 'Voulez-vous vous déconnecter ?', 'Are you sure you want to log out?'))) return;
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) { window.alert(error.message); return; }
    navigate('/login', { replace: true });
  };
  const showInstall = !installed && !suppressed && (canPrompt || showManualHelp);

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-haspopup="menu" aria-label={l('المزيد', 'Plus', 'More')}
        className="grid h-10 w-10 place-items-center rounded-xl bg-white shadow-card transition active:scale-90 dark:bg-slate-800"><MoreVertical size={18} aria-hidden /></button>
      {open && (
        <div role="menu" className="absolute end-0 top-full z-50 mt-2 max-h-[calc(100dvh-9rem)] w-72 max-w-[calc(100vw-1.5rem)] animate-scale-in space-y-1 overflow-y-auto rounded-2xl bg-white p-2 text-ink shadow-glow ring-1 ring-black/5 dark:bg-slate-800 dark:text-slate-100 dark:ring-white/10">
          {items.map(({ to, icon: Icon, label }) => <Link key={to} to={to} role="menuitem" className={row}><Icon size={18} aria-hidden />{label}</Link>)}

          {showInstall && (<>
            <button type="button" role="menuitem" className={row} onClick={() => (canPrompt ? void install() : setHelp((v) => !v))}><Download size={18} aria-hidden />{l('تثبيت التطبيق', "Installer l'application", 'Install app')}</button>
            {help && <p role="status" className="px-3 pb-1 text-xs text-muted">{i18n.t('install.ios')}</p>}
          </>)}

          <div className="flex items-center gap-3 px-3 py-2"><Languages size={18} aria-hidden className="shrink-0" />
            <div className="grid flex-1 grid-cols-3 gap-1" role="radiogroup" aria-label="Language">
              {LANGS.map((x) => (
                <button key={x.code} type="button" role="radio" aria-checked={lang === x.code} onClick={() => { void i18n.changeLanguage(x.code); applyLang(x.code as Lang); }}
                  className={`min-h-[36px] rounded-lg px-1 text-xs font-bold uppercase transition ${lang === x.code ? 'bg-brand text-white' : 'bg-gray-100 dark:bg-slate-700'}`}>{x.code}</button>))}
            </div>
          </div>

          <div className="flex items-start gap-3 px-3 py-2"><Palette size={18} aria-hidden className="mt-1 shrink-0" /><Swatches /></div>

          <button type="button" role="menuitemcheckbox" aria-checked={dark} onClick={toggleDark} className={row}>
            {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
            <span className="flex-1 text-start">{l('الوضع الداكن', 'Mode sombre', 'Dark mode')}</span>
            {dark && <Check size={16} aria-hidden className="text-brand-dark" />}
          </button>

          <hr className="my-1 border-gray-100 dark:border-slate-700" />
          <button type="button" role="menuitem" onClick={() => void logout()} className={`${row} text-red-600 hover:!bg-red-50 dark:hover:!bg-red-950`}><LogOut size={18} aria-hidden />{l('تسجيل الخروج', 'Déconnexion', 'Logout')}</button>
        </div>
      )}
    </div>
  );
}
