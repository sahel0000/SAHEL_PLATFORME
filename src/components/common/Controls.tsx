import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import i18n, { applyLang, applyTheme, LANGS, type Lang } from '@/i18n';
import { useL } from '@/hooks/useL';

export function ThemeToggle() {
  const { l } = useL(); const [dark, setDark] = useState(document.documentElement.classList.contains('dark'));
  useEffect(() => { applyTheme(dark); }, [dark]);
  return <button onClick={() => setDark((d) => !d)} aria-label={l('الوضع الداكن', 'Mode sombre', 'Dark mode')} className="grid h-9 w-9 place-items-center rounded-xl bg-white/70 text-ink shadow-card transition hover:scale-105 active:scale-95 dark:bg-slate-800 dark:text-slate-100">{dark ? <Sun size={18} /> : <Moon size={18} />}</button>;
}
export function LangSwitch() {
  const { lang } = useL();
  return (
    <select value={lang} aria-label="Language" onChange={(e) => { const v = e.target.value as Lang; void i18n.changeLanguage(v); applyLang(v); }} className="rounded-xl bg-white/70 px-2 py-2 text-sm text-ink shadow-card dark:bg-slate-800 dark:text-slate-100">
      {LANGS.map((x) => <option key={x.code} value={x.code}>{x.label}</option>)}
    </select>
  );
}
