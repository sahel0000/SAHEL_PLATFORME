import { validateEnv } from '@/lib/env';
import { formatDZD, PHONE_RE, slugify, waLink } from '@/lib/format';
import { validateImage } from '@/lib/upload';
import { errText } from '@/stores/toast';
import { useCart } from '@/features/storefront/StoreShell';
import { applyLang, dirOf } from '@/i18n';

const l = (a: string, f: string, e?: string) => e ?? f ?? a;

describe('env', () => {
  it('rejects missing config', () => expect(validateEnv({}).ok).toBe(false));
  it('accepts valid config', () => expect(validateEnv({ VITE_SUPABASE_URL: 'https://x.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'k'.repeat(30) }).ok).toBe(true));
});
describe('format helpers', () => {
  it('formats DZD per language', () => { expect(formatDZD(1500, 'ar')).toContain('د.ج'); expect(formatDZD(1500, 'fr')).toContain('DA'); expect(formatDZD(1500, 'en')).toContain('DA'); });
  it('validates Algerian mobile numbers', () => { expect(PHONE_RE.test('0550123456')).toBe(true); expect(PHONE_RE.test('+213661234567')).toBe(true); expect(PHONE_RE.test('0150123456')).toBe(false); expect(PHONE_RE.test('055012')).toBe(false); });
  it('builds WhatsApp links', () => { expect(waLink('0550 12 34 56')).toBe('https://wa.me/213550123456'); expect(waLink('+213550123456', 'a b')).toBe('https://wa.me/213550123456?text=a%20b'); });
  it('slugifies store names', () => { expect(slugify('Boutique Été Alger!')).toBe('boutique-ete-alger'); expect(slugify('  --x--  ')).toBe('x'); });
});
describe('image validation', () => {
  const f = (type: string, size: number) => { const file = new File(['x'], 'x', { type }); Object.defineProperty(file, 'size', { value: size }); return file; };
  it('accepts jpeg/png/webp up to 5MB', () => expect(validateImage(f('image/webp', 100))).toBeNull());
  it('rejects other types and big files', () => { expect(validateImage(f('application/pdf', 100))).toBe('type'); expect(validateImage(f('image/png', 6 * 1024 * 1024))).toBe('size'); });
});
describe('error messages', () => {
  it('maps database codes to readable text', () => { expect(errText(new Error('out_of_stock'), l)).toBe('Not enough stock'); expect(errText(new Error('coupon_expired'), l)).toBe('Coupon expired'); });
  it('explains row-level-security denials', () => expect(errText(new Error('new row violates row-level security policy'), l)).toContain('Not allowed'));
  it('explains the free plan limit via RLS', () => expect(errText(new Error('permission denied for table x'), l)).toContain('subscription'));
});
describe('cart (per store, browser only)', () => {
  beforeEach(() => { localStorage.clear(); useCart.getState().load('store-a'); });
  it('adds, merges and removes lines', () => {
    const c = useCart.getState(); c.add({ productId: 'p1', variantId: 'v1', qty: 1 }); c.add({ productId: 'p1', variantId: 'v1', qty: 2 }); c.add({ productId: 'p2', variantId: null, qty: 1 });
    expect(useCart.getState().lines).toHaveLength(2); expect(useCart.getState().lines[0]!.qty).toBe(3);
    useCart.getState().remove('p2', null); expect(useCart.getState().lines).toHaveLength(1);
  });
  it('caps quantity at 50 and persists per store', () => {
    useCart.getState().add({ productId: 'p1', variantId: null, qty: 60 }); useCart.getState().setQty('p1', null, 99);
    expect(useCart.getState().lines[0]!.qty).toBe(50);
    useCart.getState().load('store-b'); expect(useCart.getState().lines).toHaveLength(0);
    useCart.getState().load('store-a'); expect(useCart.getState().lines).toHaveLength(1);
  });
});
describe('language direction', () => {
  it('Arabic is RTL, French and English are LTR', () => { expect(dirOf('ar')).toBe('rtl'); expect(dirOf('fr')).toBe('ltr'); expect(dirOf('en')).toBe('ltr'); applyLang('ar'); expect(document.documentElement.dir).toBe('rtl'); applyLang('en'); expect(document.documentElement.dir).toBe('ltr'); });
});
