// تستات الأدمن – المتاجر والناس: المتاجر، مقدمي الخدمة، العمال، العملاء.
// كلها قراءة بس: مفيش حذف ولا رفض ولا تفعيل/إيقاف على حسابات حقيقية.
// لكل شاشة: All = مجموع الحالات ← منيو الصف فيها الاختيارات الصح ← "التفاصيل" بتفتح صفحة فيها البيانات الأساسية
// ← البحث بالاسم بيلاقي الصف.
import { test, expect } from '../../src/admin/fixtures';
import { AdminListName } from '../../src/admin/AdminPages';
import {
  rowIdOf,
  rowMenuActions,
  closeMenu,
  openRowDetails,
  expectAllEqualsSum,
} from '../../src/admin/AdminDetails';

type Screen = {
  title: string;
  list: AdminListName;
  /** مسار صفحة التفاصيل (/dashboard/<path>/<id>) */
  path: string;
  /** تابات الحالة اللي مجموعها = All (من غير التراش) */
  statuses: string[];
  /** كلمات لازم تكون في testids منيو الصف */
  actions: string[];
  /** testid صفحة التفاصيل */
  detailsPage: string;
  /** testids لازم تظهر في صفحة التفاصيل */
  detailsShows: string[];
};

const SCREENS: Screen[] = [
  {
    title: 'Stores',
    list: 'stores',
    path: 'stores',
    statuses: ['pending', 'approved', 'rejected'],
    actions: ['view', 'edit', 'delete'],
    detailsPage: 'store-details-page',
    detailsShows: [
      'store-details-title',
      'store-details-approval-status',
      'store-details-info-category',
      'store-details-info-provider',
      'store-details-info-phone',
      'store-details-info-branches',
      'store-details-service-fees',
      'store-details-action-edit',
      'store-details-action-edit-service-fees',
      'quick-navigation-branches',
    ],
  },
  {
    title: 'Providers',
    list: 'providers',
    path: 'providers',
    statuses: ['active', 'inactive'],
    actions: ['view', 'delete'],
    detailsPage: 'provider-details-page',
    detailsShows: [
      'provider-details-title',
      'provider-details-status',
      'provider-details-info-name',
      'provider-details-info-phone',
      'provider-details-subscription-plan',
      'provider-details-summary-orders',
      'provider-details-summary-appointments',
      'provider-details-action-impersonate',
      'quick-navigation-branches',
      'quick-navigation-withdrawals',
    ],
  },
  {
    title: 'Workers',
    list: 'workers',
    path: 'workers',
    statuses: ['active', 'inactive'],
    actions: ['view', 'delete'],
    detailsPage: 'worker-details-page',
    detailsShows: [
      'worker-details-title',
      'worker-details-status',
      'worker-details-info-name',
      'worker-details-info-phone',
      'worker-details-store-branches',
      'worker-details-summary-appointments',
    ],
  },
  {
    title: 'Customers',
    list: 'customers',
    path: 'customers',
    statuses: ['active', 'inactive'],
    actions: ['view', 'delete'],
    detailsPage: 'user-details-page',
    detailsShows: [
      'user-details-title',
      'user-details-status',
      'user-details-info-name',
      'user-details-info-phone',
      'user-details-orders-card',
      'user-details-appointments-card',
    ],
  },
];

for (const s of SCREENS) {
  test.describe(`${s.title}`, () => {
    // All = مجموع الحالات (التراش بيتعد لوحده)
    test('All equals the sum of the status tabs', async ({ list }) => {
      const l = list(s.list);
      await l.goto();
      await expectAllEqualsSum(l, s.statuses);
    });

    // منيو الصف: التفاصيل + الاختيارات المتوقعة (بنقفلها من غير ما نختار حاجة)
    test(`row menu offers ${s.actions.join(' / ')}`, async ({ list, page }) => {
      const l = list(s.list);
      await l.goto();
      test.skip((await l.rows.count()) === 0, `No ${s.title.toLowerCase()} on staging`);
      const ids = await rowMenuActions(page, l, l.rows.first());
      for (const a of s.actions) {
        expect(
          ids.some((id) => id.includes(a)),
          `menu has "${a}" (got: ${ids.join(', ')})`,
        ).toBe(true);
      }
      await closeMenu(page);
    });

    // "التفاصيل" بتفتح صفحة التفاصيل بالـ id الصح، وكل الكروت الأساسية ظاهرة
    test('view details opens the details page with the main information', async ({ list, page, health }) => {
      const l = list(s.list);
      await l.goto();
      test.skip((await l.rows.count()) === 0, `No ${s.title.toLowerCase()} on staging`);
      const row = l.rows.first();
      const id = await rowIdOf(row);
      await openRowDetails(page, l, row);
      await expect(page).toHaveURL(new RegExp(`/dashboard/${s.path}/${id}$`));
      await expect(page.getByTestId(s.detailsPage)).toBeVisible({ timeout: 45_000 });
      for (const tid of s.detailsShows) {
        await expect(page.getByTestId(tid), tid).toBeVisible();
      }
      await expect(page.getByText(/\b(undefined|NaN|Invalid Date)\b/)).toHaveCount(0);
      await health.expectHealthy();
    });

    // البحث باسم أول صف بيلاقيه
    test('search by name finds the row', async ({ list }) => {
      const l = list(s.list);
      await l.goto();
      test.skip((await l.rows.count()) === 0, `No ${s.title.toLowerCase()} on staging`);
      const name = (
        await l.rows.first().locator(`a[href^="/dashboard/${s.path}/"]`).first().innerText()
      ).trim();
      test.skip(!name, 'first row has no name link');
      await l.searchFor(name);
      await expect(l.row(name).first()).toBeVisible({ timeout: 30_000 });
    });
  });
}

test.describe('Stores – extra checks', () => {
  // صف المتجر فيه لينك لمقدم الخدمة بتاعه، واللينك بيفتح صفحة مقدم الخدمة
  test('store row links to its provider details', async ({ list, page }) => {
    const l = list('stores');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No stores on staging');
    const link = l.rows.first().locator('a[href^="/dashboard/providers/"]').first();
    const href = (await link.getAttribute('href')) ?? '';
    await link.click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.getByTestId('provider-details-page')).toBeVisible({ timeout: 45_000 });
  });

  // "الفروع" من صفحة تفاصيل المتجر بيودّي على شاشة الفروع
  test('quick navigation "Branches" opens the branches screen', async ({ list, page }) => {
    const l = list('stores');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No stores on staging');
    await openRowDetails(page, l, l.rows.first());
    await expect(page.getByTestId('store-details-page')).toBeVisible({ timeout: 45_000 });
    await page.getByTestId('quick-navigation-branches').click();
    await expect(page).toHaveURL(/\/dashboard\/branches/);
    await expect(page.getByTestId('branches-page')).toBeVisible({ timeout: 45_000 });
  });

  // تاب "المقبولة": كل الصفوف حالتها Approved
  test('the Approved tab only lists approved stores', async ({ list }) => {
    const l = list('stores');
    await l.goto();
    await l.tab('approved').click();
    await expect(l.rows.first()).toBeVisible({ timeout: 30_000 });
    const texts = await l.rows.allInnerTexts();
    for (const t of texts) {
      expect(t, 'row status').toMatch(/Approved|مقبول/);
    }
  });

  // قرار المنتج: الأدمن يقدر يرفض متجر حتى بعد ما اتقبل ← المتجر المقبول فيه "رفض" في المنيو
  // (كان مسجّل باج A6 واتقفل "مش باج")
  test('an approved store can still be rejected from the row menu', async ({ list, page }) => {
    const l = list('stores');
    await l.goto();
    await l.tab('approved').click();
    await expect(l.rows.first()).toBeVisible({ timeout: 30_000 });
    const ids = await rowMenuActions(page, l, l.rows.first());
    await closeMenu(page);
    expect(
      ids.some((id) => id.includes('reject')),
      `"Reject" in the menu of an approved store (${ids.join(', ')})`,
    ).toBe(true);
  });
});
