// تستات الأدمن – الطلبات والمواعيد والتقييمات.
// قراءة بس: مفيش تغيير حالة ولا استرداد فلوس ولا إلغاء ولا إخفاء تقييم (دي عمليات على فلوس وحسابات حقيقية).
// بنتأكد إن الاختيارات موجودة في المنيو وبنقفلها من غير ما ندوس.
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
  path: string;
  statuses: string[];
  actions: string[];
  detailsPage: string;
  detailsShows: string[];
};

const SCREENS: Screen[] = [
  {
    title: 'Orders',
    list: 'orders',
    path: 'orders',
    statuses: ['received', 'preparing', 'ready', 'picked_up', 'canceled'],
    // تغيير الحالة والإلغاء بيظهروا حسب حالة الطلب (الطلب الملغي مالوش إلغاء) – فالثابت بس التفاصيل والاسترداد
    actions: ['view-details', 'start-refund'],
    detailsPage: 'order-details-page',
    detailsShows: [
      'order-financial-details-card',
      'order-details-internal-note-input',
      'order-details-internal-note-save',
    ],
  },
  {
    title: 'Appointments',
    list: 'appointments',
    path: 'appointments',
    statuses: ['received', 'in_progress', 'completed', 'cancelled', 'no_show'],
    actions: ['view', 'start-refund'],
    detailsPage: 'appointment-details-page',
    detailsShows: [
      'appointment-details-status',
      'appointment-basic-info-card',
      'appointment-financial-details-card',
      'appointment-reschedule-history-card',
      'appointment-internal-note-input',
      'appointment-transactions-card',
      'appointment-activity-history-card',
    ],
  },
  {
    title: 'Reviews',
    list: 'reviews',
    path: 'reviews',
    statuses: ['visible', 'hidden'],
    actions: ['view-details'],
    detailsPage: 'review-details-page',
    detailsShows: [],
  },
];

for (const s of SCREENS) {
  test.describe(s.title, () => {
    test('All equals the sum of the status tabs', async ({ list }) => {
      const l = list(s.list);
      await l.goto();
      await expectAllEqualsSum(l, s.statuses);
    });

    // كل تاب بيعرض عدد صفوف على قد الرقم اللي عليه (الصفحة الأولى بس)
    test('each status tab shows rows only when its count is above 0', async ({ list, page }) => {
      const l = list(s.list);
      await l.goto();
      for (const st of s.statuses) {
        const n = await l.tabCount(st);
        await l.tab(st).click();
        await page.waitForTimeout(1_000);
        await l.waitForRows().catch(() => undefined);
        if (n === 0) {
          await expect(l.rows, `"${st}" has 0 → empty table`).toHaveCount(0, { timeout: 30_000 });
        } else {
          // الجدول بيحمّل بعد الضغط على التاب – بنستنى لحد ما الصفوف تظهر
          await expect
            .poll(() => l.rows.count(), { message: `"${st}" has ${n} → shows rows`, timeout: 30_000 })
            .toBeGreaterThan(0);
          expect(await l.rows.count(), `"${st}" shows at most ${n} rows`).toBeLessThanOrEqual(n);
        }
      }
    });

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

    test('view details opens the details page', async ({ list, page, health }) => {
      const l = list(s.list);
      await l.goto();
      test.skip((await l.rows.count()) === 0, `No ${s.title.toLowerCase()} on staging`);
      const row = l.rows.first();
      const id = await rowIdOf(row);
      await openRowDetails(page, l, row);
      await expect(page).toHaveURL(new RegExp(`/dashboard/${s.path}/${id}$`));
      await expect(
        page.getByTestId(s.detailsPage).or(page.locator('[data-testid$="-details-page"]')).first(),
      ).toBeVisible({ timeout: 45_000 });
      for (const tid of s.detailsShows) {
        await expect(page.getByTestId(tid), tid).toBeVisible();
      }
      await expect(page.getByText(/\b(undefined|NaN|Invalid Date)\b/)).toHaveCount(0);
      await health.expectHealthy();
    });
  });
}

test.describe('Reviews – visibility switch', () => {
  // كل صف تقييم فيه سويتش إظهار/إخفاء (مش بندوس عليه)
  test('every review row has a visibility switch', async ({ list }) => {
    const l = list('reviews');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No reviews on staging');
    const n = await l.rows.count();
    for (let i = 0; i < n; i++) {
      await expect(l.rows.nth(i).locator('[data-testid^="review-visibility-status-switch-"]')).toBeVisible();
    }
  });
});
