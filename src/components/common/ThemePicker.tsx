import { Check, Palette as PaletteIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { applyPalette, currentPalette, PALETTES } from '@/lib/theme';
import { useL } from '@/hooks/useL';

function usePaletteId() {
  const [id, setId] = useState(currentPalette().id);
  useEffect(() => { const on = (e: Event) => setId((e as CustomEvent<string>).detail); window.addEventListener('sahel:palette', on); return () => window.removeEventListener('sahel:palette', on); }, []);
  return id;
}

/** Row of color swatches: click one and the entire app changes color instantly. */
export function Swatches({ big = false }: { big?: boolean }) {
  const { l, lang } = useL(); const id = usePaletteId();
  return (
    <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={l('لون التطبيق', "Couleur de l'application", 'App color')}>
      {PALETTES.map((p) => (
        <button key={p.id} role="radio" aria-checked={id === p.id} title={p.name[lang === 'ar' ? 0 : lang === 'en' ? 2 : 1]} onClick={() => applyPalette(p.id)}
          className={`relative grid place-items-center rounded-full transition-all duration-300 hover:scale-110 active:scale-90 ${big ? 'h-12 w-12' : 'h-8 w-8'} ${id === p.id ? 'scale-110 ring-4 ring-offset-2 ring-offset-white dark:ring-offset-slate-900' : ''}`}
          style={{ background: p.hex, ['--tw-ring-color' as string]: `${p.hex}66` }}>
          {id === p.id && <Check size={big ? 22 : 15} className="animate-pop text-white" aria-hidden />}
        </button>))}
    </div>
  );
}

/** Compact header control: a palette button that opens the swatches. */
export function ThemePicker() {
  const { l } = useL(); const [open, setOpen] = useState(false); const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const out = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); }; document.addEventListener('mousedown', out); return () => document.removeEventListener('mousedown', out); }, []);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-label={l('تغيير اللون', 'Changer la couleur', 'Change color')} className="grid h-10 w-10 place-items-center rounded-2xl bg-white/80 text-brand-dark shadow-soft transition hover:scale-105 active:scale-95 dark:bg-slate-800"><PaletteIcon size={18} /></button>
      {open && <div className="absolute end-0 z-50 mt-2 animate-scale-in rounded-2xl bg-white p-3 shadow-glow dark:bg-slate-800"><Swatches /></div>}
    </div>
  );
}
