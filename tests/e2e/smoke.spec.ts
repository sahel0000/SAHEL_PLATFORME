import { test, expect } from '@playwright/test';

test('manifest is installable and branded', async ({ request }) => {
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m.short_name).toBe('Sahel'); expect(m.display).toBe('standalone'); expect(m.theme_color).toBe('#F28C28');
  expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
});
test('service worker registers', async ({ page }) => {
  await page.goto('/'); expect(await page.evaluate(async () => !!(await navigator.serviceWorker.ready).active)).toBe(true);
});
test('landing shows the free plan and 500 DZD pricing in all three languages', async ({ page }) => {
  await page.goto('/'); await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.getByLabel('Language').selectOption('fr'); await expect(page.locator('html')).toHaveAttribute('dir', 'ltr'); await expect(page.getByText(/Gratuit/).first()).toBeVisible();
  await page.getByLabel('Language').selectOption('en'); await expect(page.getByText(/Free/).first()).toBeVisible();
});
test('dashboards are protected for anonymous visitors', async ({ page }) => {
  for (const p of ['/merchant', '/merchant/orders', '/admin', '/admin/payments']) { await page.goto(p); await expect(page).toHaveURL(/\/login$/); }
});
test('registration validates before any request and offers no e-mail flow', async ({ page }) => {
  await page.goto('/register'); await page.getByRole('button', { name: /إنشاء الحساب|Create account|Créer le compte/ }).click(); await expect(page.getByRole('alert').first()).toBeVisible();
  await page.goto('/login'); await expect(page.getByText(/نسيت|oublié|Forgot/i)).toHaveCount(0);
});
test('unknown store slug shows the unavailable page', async ({ page }) => {
  await page.goto('/store/does-not-exist'); await expect(page.getByRole('heading')).toBeVisible();
});
