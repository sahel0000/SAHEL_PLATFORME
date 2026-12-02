import { useTranslation } from 'react-i18next';
export type Lang = 'ar' | 'fr' | 'en';
/** Inline trilingual helper: l('عربي', 'Français', 'English'). English falls back to French if omitted. */
export function useL() {
  const { i18n } = useTranslation();
  const lang = (['ar', 'fr', 'en'].includes(i18n.language) ? i18n.language : 'ar') as Lang;
  return { ar: lang === 'ar', lang, l: (a: string, f: string, e?: string) => (lang === 'ar' ? a : lang === 'en' ? e ?? f : f) };
}
