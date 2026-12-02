export function formatDZD(value: number, lang: string): string {
  const n = new Intl.NumberFormat(lang === 'ar' ? 'ar-DZ-u-nu-latn' : lang === 'en' ? 'en-US' : 'fr-DZ').format(value);
  return lang === 'ar' ? `${n} د.ج` : `${n} DA`;
}
export const fmtDate = (d: string | Date, lang: string) => new Date(d).toLocaleDateString(lang === 'ar' ? 'ar-DZ-u-nu-latn' : lang === 'en' ? 'en-GB' : 'fr-DZ');
export const fmtDateTime = (d: string | Date, lang: string) => new Date(d).toLocaleString(lang === 'ar' ? 'ar-DZ-u-nu-latn' : lang === 'en' ? 'en-GB' : 'fr-DZ');
export function publicUrl(bucket: string, path: string): string {
  const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  return base && path ? `${base}/storage/v1/object/public/${bucket}/${path}` : '';
}
/** 0550… / +213550… -> wa.me link */
export function waLink(raw: string, text?: string): string {
  let d = raw.replace(/[^\d+]/g, '').replace(/^\+/, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('0')) d = '213' + d.slice(1);
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
}
export const PHONE_RE = /^(\+213|0)[5-7][0-9]{8}$/;
export const slugify = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
