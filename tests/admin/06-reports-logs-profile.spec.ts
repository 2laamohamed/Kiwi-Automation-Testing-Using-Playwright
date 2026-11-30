// تستات التقارير وسجل النشاط والمتاجر المسحوبة والبروفايل في الأدمن – كلها قراءة بس.
// البروفايل: مفيش أي تغيير في الإيميل أو الباسورد.
import { test, expect } from '../../src/admin/fixtures';
import { adminEnv } from '../../src/admin/adminEnv';
import { bi } from '../../src/admin/adminI18n';

const REPORT_TABS = [
  'summary',
  'revenue',
  'orders',
  'appointments',
  'providers',
  'stores-branches',
  'customers',
  'withdrawals',
];

test.describe('Reports & analytics', () => {
  // كل تاب في التقارير بيفتح من غير crash ومن غير API بيرجّع 5xx
  for (const tab of REPORT_TABS) {
    test(`reports tab "${tab}" opens`, async ({ page, health }) => {
      await page.goto('/dashboard/reports/summary');
      await expect(page.getByTestId('analytics-reports-layout')).toBeVisible({ timeout: 45_000 });
      await page.getByTestId(`reports-tab-${tab}`).click();
      await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
      await expect(page).not.toHaveURL(/\/login/);
      await expect(page.getByText(/Application error|Something went wrong/i)).toHaveCount(0);
      await health.expectHealthy();
    });
  }

  // فلاتر الفترة (النهارده / امبارح / آخر 7 أيام ...) موجودة، والملخص فيه تصدير CSV و PDF
  test('period filters and CSV / PDF export are available on the summary', async ({ page }) => {
    await page.goto('/dashboard/reports/summary');
    await expect(page.getByTestId('reports-period-filter-bar')).toBeVisible({ timeout: 45_000 });
    for (const p of ['today', 'yesterday', 'custom']) {
      await expect(page.getByTestId(`reports-period-${p}`)).toBeVisible();
    }
    await expect(page.getByTestId('reports-summary-export-csv')).toBeVisible();
    await expect(page.getByTestId('reports-summary-export-pdf')).toBeVisible();
    await page.getByTestId('reports-period-yesterday').click();
    await expect(page.getByTestId('reports-executive-summary')).toBeVisible({ timeout: 30_000 });
  });
});

test.describe('Activity log', () => {
  // سجل النشاط فيه صفوف، وكل صف ليه "تفاصيل"
  test('has entries and each entry has details', async ({ list, page }) => {
    const l = list('activityLog');
    await l.goto();
    await expect(l.rows.first()).toBeVisible({ timeout: 30_000 });
    await expect(
      page.locator('[data-testid^="activity-log-row-"][data-testid$="-details"]').first(),
    ).toBeVisible();
  });
});

test.describe('Scraped stores', () => {
  // المتاجر المسحوبة: All = Running + Completed + Failed، وزرار إنشاء عملية سحب جديدة موجود
  test('All equals Running + Completed + Failed and the create button is shown', async ({ list, page }) => {
    const l = list('scrapedStores');
    await l.goto();
    const sum =
      (await l.tabCount('running')) + (await l.tabCount('completed')) + (await l.tabCount('failed'));
    expect(await l.tabCount('all')).toBe(sum);
    await expect(page.getByTestId('scraping-runs-open-create-dialog')).toBeVisible();
  });
});

test.describe('My profile', () => {
  // البروفايل بيعرض إيميل الأدمن، وفيه "Edit Profile" و "Change Password" (التست مش بيغيّر حاجة)
  test('shows the admin email with Edit Profile and Change Password', async ({ page }) => {
    await page.goto('/dashboard/profile');
    await expect(page.getByText(adminEnv.email || 'admin@admin.com').first()).toBeVisible({
      timeout: 45_000,
    });
    await expect(page.getByRole('button', { name: bi('Edit Profile') })).toBeVisible();
    await expect(page.getByRole('button', { name: bi('Change Password') }).first()).toBeVisible();
  });
});

test.describe('Dashboard home', () => {
  // الرئيسية: فلتر الفترة، ملخص الأداء المالي، ومبدّل العملة
  test('period filter, financial summary and currency switcher', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByTestId('dashboard-period-filter')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId('financial-performance-summary-section')).toBeVisible();
    await expect(page.getByTestId('currency-switcher-trigger')).toBeVisible();
  });
});
