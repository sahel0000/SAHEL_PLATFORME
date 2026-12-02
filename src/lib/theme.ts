// Color themes: one click re-colors the whole app (landing, auth, dashboards) through CSS variables.
export interface Palette { id: string; name: [string, string, string]; brand: string; dark: string; light: string; hex: string }
export const PALETTES: Palette[] = [
  { id: 'orange', name: ['برتقالي', 'Orange', 'Orange'], brand: '242 140 40', dark: '230 106 22', light: '255 240 223', hex: '#F28C28' },
  { id: 'turquoise', name: ['تركوازي', 'Turquoise', 'Turquoise'], brand: '14 138 154', dark: '8 96 112', light: '224 245 247', hex: '#0E8A9A' },
  { id: 'emerald', name: ['أخضر', 'Émeraude', 'Emerald'], brand: '16 163 105', dark: '5 122 76', light: '220 247 235', hex: '#10A369' },
  { id: 'blue', name: ['أزرق', 'Bleu', 'Blue'], brand: '37 99 235', dark: '29 70 180', light: '224 234 253', hex: '#2563EB' },
  { id: 'violet', name: ['بنفسجي', 'Violet', 'Violet'], brand: '124 92 230', dark: '91 61 196', light: '237 232 252', hex: '#7C5CE6' },
  { id: 'rose', name: ['وردي', 'Rose', 'Rose'], brand: '232 72 120', dark: '190 40 90', light: '253 228 236', hex: '#E84878' },
];
const KEY = 'sahel.palette';
export function currentPalette(): Palette {
  let id: string | null = null; try { id = localStorage.getItem(KEY); } catch { /* storage unavailable */ }
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0]!;
}
export function applyPalette(id: string) {
  const p = PALETTES.find((x) => x.id === id) ?? PALETTES[0]!; const r = document.documentElement.style;
  r.setProperty('--brand', p.brand); r.setProperty('--brand-dark', p.dark); r.setProperty('--brand-light', p.light);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.hex);
  try { localStorage.setItem(KEY, p.id); localStorage.setItem(`${KEY}.vars`, JSON.stringify([p.brand, p.dark, p.light, p.hex])); } catch { /* storage unavailable */ }
  window.dispatchEvent(new CustomEvent('sahel:palette', { detail: p.id }));
}
