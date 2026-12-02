import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

export type Lang = 'ar' | 'fr' | 'en';
export const LANGS: { code: Lang; label: string }[] = [{ code: 'ar', label: 'العربية' }, { code: 'fr', label: 'Français' }, { code: 'en', label: 'English' }];
export const dirOf = (l: string) => (l === 'ar' ? 'rtl' : 'ltr');
export function applyLang(l: Lang) {
  document.documentElement.lang = l; document.documentElement.dir = dirOf(l);
  try { localStorage.setItem('sahel.lang', l); } catch { /* storage unavailable */ }
}
export function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark);
  try { localStorage.setItem('sahel.theme', dark ? 'dark' : 'light'); } catch { /* storage unavailable */ }
}
let saved: string | null = null;
try { saved = localStorage.getItem('sahel.lang'); } catch { /* storage unavailable */ }
const initial: Lang = saved === 'fr' || saved === 'en' ? saved : 'ar';
// Page copy lives next to each component (useL); i18next provides the language state and detection.
void i18n.use(initReactI18next).init({ resources: { ar: { translation: {} }, fr: { translation: {} }, en: { translation: {} } }, lng: initial, fallbackLng: 'ar', interpolation: { escapeValue: false } });
if (typeof document !== 'undefined') applyLang(initial);
export default i18n;
