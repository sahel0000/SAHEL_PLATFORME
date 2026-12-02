/** Maps a color name typed by the merchant (ar / fr / en) or a #hex to a CSS color for swatches. */
const TABLE: Record<string, string[]> = {
  '#111111': ['black', 'noir', 'أسود', 'اسود'], '#ffffff': ['white', 'blanc', 'أبيض', 'ابيض'], '#e11d48': ['red', 'rouge', 'أحمر', 'احمر'],
  '#2563eb': ['blue', 'bleu', 'أزرق', 'ازرق'], '#16a34a': ['green', 'vert', 'أخضر', 'اخضر'], '#facc15': ['yellow', 'jaune', 'أصفر', 'اصفر'],
  '#f97316': ['orange', 'برتقالي'], '#ec4899': ['pink', 'rose', 'وردي'], '#9333ea': ['purple', 'violet', 'بنفسجي', 'موف'],
  '#9ca3af': ['gray', 'grey', 'gris', 'رمادي'], '#7c4a2d': ['brown', 'marron', 'بني'], '#d6c3a1': ['beige', 'بيج'],
  '#d4af37': ['gold', 'doré', 'dore', 'ذهبي'], '#c0c0c0': ['silver', 'argent', 'argenté', 'فضي'], '#1e3a8a': ['navy', 'bleu marine', 'كحلي'],
  '#14b8a6': ['turquoise', 'تركوازي'], '#7f1d1d': ['bordeaux', 'burgundy', 'عنابي'], '#84cc16': ['lime', 'citron vert'], '#0ea5e9': ['sky', 'ciel', 'سماوي'],
};
export const COLOR_NAMES = ['Noir', 'Blanc', 'Rouge', 'Bleu', 'Vert', 'Jaune', 'Orange', 'Rose', 'Violet', 'Gris', 'Marron', 'Beige', 'Doré', 'Argenté', 'أسود', 'أبيض', 'أحمر', 'أزرق', 'أخضر', 'أصفر'];
export function colorCss(name: string): string | null {
  const n = name.trim().toLowerCase(); if (!n) return null;
  const hex = n.match(/#(?:[0-9a-f]{6}|[0-9a-f]{3})\b/); if (hex) return hex[0];
  for (const [css, names] of Object.entries(TABLE)) if (names.some((x) => n === x || n.includes(x))) return css;
  return typeof CSS !== 'undefined' && CSS.supports('color', n) ? n : null;
}
