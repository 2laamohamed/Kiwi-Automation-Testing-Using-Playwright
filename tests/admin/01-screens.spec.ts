// تستات الأدمن – كل الشاشات بتفتح من غير crash، وشاشات الجداول (التابات بأرقام، البحث، صفحة الدخول).
// الحساب: يوزر الأدمن الثابت (ADMIN_EMAIL / ADMIN_PASSWORD في .env) – السيشن من auth.setup.ts.
import { test, expect } from '../../src/admin/fixtures';
import { ADMIN_LISTS, AdminListName, AdminLogin } from '../../src/admin/AdminPages';
import { adminEnv } from '../../src/admin/adminEnv';

/** كل صفحات المنيو الجانبي */
const ROUTES = [
  '/dashboard',
  '/dashboard/activity-log',
  '/dashboard/reports/summary',
  '/dashboard/stores',
  '/dashboard/branches',
  '/dashboard/scraped-stores',
  '/dashboard/orders',
  '/dashboard/appointments',
  '/dashboard/reviews',
  '/dashboard/complaints',
  '/dashboard/help-support',
  '/dashboard/transactions',
  '/dashboard/refunds',
  '/dashboard/wallets',
  '/dashboard/payment-issues',
  '/dashboard/withdrawals',
  '/dashboard/business-categories',
  '/dashboard/service-categories',
  '/dashboard/product-categories',
  '/dashboard/equipment-categories',
  '/dashboard/experience-levels',
  '/dashboard/audiences',
  '/dashboard/campaign-notifications',
  '/dashboard/banners',
  '/dashboard/coupons',
  '/dashboard/countries',
  '/dashboard/plans',
  '/dashboard/plan-subscriptions',
  '/dashboard/equipment-items',
  '/dashboard/services',
  '/dashboard/products',
  '/dashboard/customers',
  '/dashboard/workers',
  '/dashboard/staff',
  '/dashboard/providers',
  '/dashboard/roles',
  '/dashboard/landing-page/contact-information',
  '/dashboard/landing-page/contact-messages',
  '/dashboard/profile',
  '/dashboard/settings',
];

// صفحة الدخول – في context لوحده من غير سيشن (عشان مانخرجش الأدمن من باقي التستات)
test.describe('Admin login page', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  // الضغط على Sign In والخانات فاضية: المتوقع نفضل على /login
  test('empty email and password do not sign in', async ({ page }) => {
    const login = new AdminLogin(page);
    await login.goto();
    await login.submit.click();
    await page.waitForTimeout(2_000);
    await expect(page).toHaveURL(/\/login/);
  });

  // باسورد غلط: المتوقع نفضل على /login ومانوصلش للداشبورد
  test('wrong password is rejected', async ({ page }) => {
    const login = new AdminLogin(page);
    await login.login(adminEnv.email || 'admin@admin.com', 'wrong-password-qa');
    await page.waitForTimeout(4_000);
    await expect(page).toHaveURL(/\/login/);
  });

  // فتح صفحة جوه الداشبورد من غير login: المتوقع تحويل لـ /login
  test('dashboard redirects to login when signed out', async ({ page }) => {
    await page.goto('/dashboard/stores');
    await expect(page).toHaveURL(/\/login/, { timeout: 30_000 });
  });
});

// كل شاشة في المنيو بتفتح: مش بترجع على /login، مفيش "Application error"، ومفيش API رجّع 5xx
test.describe('Every admin screen opens', () => {
  for (const route of ROUTES) {
    test(`${route} opens without errors`, async ({ page, health }) => {
      // (BUG N12) عنوان تاب صفحة السحب "Scraping" بس – من غير "- Kiwi" زي باقي الصفحات
      if (route === '/dashboard/scraped-stores') {
        test.fail(true, 'N12 – the browser tab title is "Scraping" without "- Kiwi" (FE, Low)');
        test.info().annotations.push({
          type: 'known bug N12',
          description: 'Scraped stores page title has no "Kiwi"',
        });
      }
      await page.goto(route);
      await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
      await expect(page).not.toHaveURL(/\/login/);
      // محتوى الشاشة: الـ testid بتاعها أو الـ layout (التقارير) أو جدول (Staff / Roles مالهمش testid)
      await expect(
        page.locator('main, [data-testid$="-page"], [data-testid$="-layout"], table').first(),
      ).toBeVisible({ timeout: 45_000 });
      await expect(page).toHaveTitle(/Kiwi/);
      await expect(page.getByText(/Application error|Something went wrong/i)).toHaveCount(0);
      await health.expectHealthy();
    });
  }
});

// شاشات الجداول: تاب "All" عليه رقم، والبحث بنص مش موجود بيفضّي الجدول
test.describe('List screens', () => {
  for (const name of Object.keys(ADMIN_LISTS) as AdminListName[]) {
    test(`${name}: status tabs show counts and a no-match search empties the table`, async ({ list }) => {
      const l = list(name);
      await l.goto();
      // سجل النشاط مفيهوش تابات حالة
      if (name !== 'activityLog') {
        expect(await l.tabCount('all'), '"All" count').toBeGreaterThanOrEqual(0);
      }
      await l.searchFor('zz-qa-no-match-zz');
      await expect(l.rows).toHaveCount(0, { timeout: 30_000 });
    });
  }
});
