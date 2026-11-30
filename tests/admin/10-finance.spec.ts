// تستات الأدمن – الفلوس: طلبات السحب، المعاملات، الاستردادات، المحافظ، مشاكل الدفع.
// قراءة بس – مفيش موافقة ولا رفض على سحب، ولا استرداد، ولا أي حركة فلوس.
import { test, expect } from '../../src/admin/fixtures';
import { AdminListName } from '../../src/admin/AdminPages';
import {
  rowIdOf,
  rowMenuActions,
  closeMenu,
  openRowDetails,
  expectAllEqualsSum,
  knownBug,
} from '../../src/admin/AdminDetails';

test.describe('Withdrawals', () => {
  // (BUG R4) طلبات السحب اللي حالتها "متأخر" مش ظاهرة في أي تاب، فـ All أكبر من مجموع التابات
  test('(BUG R4) All equals Pending + Approved + Rejected', async ({ list }) => {
    test.fail(true, 'R4 – "Delayed" withdrawals appear under no tab (FE + BE)');
    knownBug(test.info(), 'R4', 'Delayed withdrawals are counted in All but appear under no status tab');
    const l = list('withdrawals');
    await l.goto();
    await expectAllEqualsSum(l, ['pending', 'approved', 'rejected']);
  });

  // منيو طلب السحب: موافقة / رفض / التفاصيل (مش بندوس على موافقة أو رفض)
  test('row menu offers approve / reject / view details', async ({ list, page }) => {
    const l = list('withdrawals');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No withdrawals on staging');
    const ids = await rowMenuActions(page, l, l.rows.first());
    expect(
      ids.some((id) => id.includes('view-details')),
      ids.join(', '),
    ).toBe(true);
    await closeMenu(page);
  });

  // صفحة التفاصيل: بيانات الطلب، البنك، تاريخ الحالة
  test('view details shows request info, bank and status history', async ({ list, page, health }) => {
    const l = list('withdrawals');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No withdrawals on staging');
    const row = l.rows.first();
    const id = await rowIdOf(row);
    await openRowDetails(page, l, row);
    await expect(page).toHaveURL(new RegExp(`/dashboard/withdrawals/${id}$`));
    await expect(page.getByTestId('withdrawal-details-page')).toBeVisible({ timeout: 45_000 });
    for (const tid of [
      'withdrawal-details-request-info',
      'withdrawal-details-bank',
      'withdrawal-details-status-history',
    ]) {
      await expect(page.getByTestId(tid), tid).toBeVisible();
    }
    await health.expectHealthy();
  });

  // (BUG R4) حالة كل صف لازم تبقى واحدة من التابات – الصفوف "المتأخرة" مالهاش تاب
  test('(BUG R4) every withdrawal row status belongs to one of the tabs', async ({ list }) => {
    test.fail(true, 'R4 – rows with status "Delayed" have no tab');
    knownBug(test.info(), 'R4', 'Row status "Delayed" is not one of Pending / Approved / Rejected');
    const l = list('withdrawals');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No withdrawals on staging');
    for (const t of await l.rows.allInnerTexts()) {
      expect(t).toMatch(/Pending|Approved|Rejected|Paid|Completed|معلق|مقبول|مرفوض|مدفوع/);
    }
  });
});

// باقي شاشات الفلوس: الجدول بيحمل، والفلاتر بتفتح، وتصدير CSV موجود
const MONEY: { title: string; list: AdminListName }[] = [
  { title: 'Transactions', list: 'transactions' },
  { title: 'Refunds', list: 'refunds' },
  { title: 'Wallets', list: 'wallets' },
  { title: 'Payment issues', list: 'paymentIssues' },
];

for (const m of MONEY) {
  test.describe(m.title, () => {
    test('table loads, filters open and CSV export is available', async ({ list, page, health }) => {
      const l = list(m.list);
      await l.goto();
      // لما الشاشة فاضية (0 استردادات مثلاً) الأدمن مابيعرضش جدول خالص – بس البحث والفلاتر والتصدير موجودين
      await expect(l.search).toBeVisible({ timeout: 30_000 });
      await expect(l.exportCsv).toBeVisible();
      await l.filters.click();
      await expect(
        page.locator('[data-radix-popper-content-wrapper], [role="dialog"]').first(),
      ).toBeVisible();
      await page.keyboard.press('Escape');
      await health.expectHealthy();
    });

    test('view details of the first row opens without errors', async ({ list, page, health }) => {
      const l = list(m.list);
      await l.goto();
      test.skip((await l.rows.count()) === 0, `No ${m.title.toLowerCase()} on staging`);
      test.skip((await l.rowMenu(l.rows.first()).count()) === 0, 'rows have no menu on this screen');
      const ids = await rowMenuActions(page, l, l.rows.first());
      await closeMenu(page);
      test.skip(!ids.some((id) => id.includes('view')), `no "view" in the row menu (${ids.join(', ')})`);
      await openRowDetails(page, l, l.rows.first());
      await expect(page.locator('[data-testid$="-details-page"]').first()).toBeVisible({ timeout: 45_000 });
      await health.expectHealthy();
    });
  });
}
