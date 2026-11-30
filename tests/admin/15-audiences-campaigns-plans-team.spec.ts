// تستات الأدمن – الجماهير، الحملات والإشعارات، اشتراكات الخطط، فريق العمل، الأدوار.
// - الحملات: مفيش حملة بتتبعت (بتوصل push لأجهزة حقيقية) – validation وإلغاء بس.
// - الجماهير: مالهاش حذف من الأدمن ← validation وإلغاء بس.
// - اشتراكات الخطط: الخطة المجانية بس على staging ← مفيش تغيير ولا إلغاء اشتراك.
// - فريق العمل: مفيش موظف أدمن جديد بيتعمل – validation بس.
// - الأدوار: دور "QA Auto Role …" بيتعمل ← بيتعدّل ← بيتمسح (وفي afterAll أي دور QA Auto لسه موجود بيتمسح).
import { Page } from '@playwright/test';
import { test, expect, openAdminPage } from '../../src/admin/fixtures';
import { anyDialog, closeSuccessDialog } from '../../src/admin/AdminPages';
import {
  rowIdOf,
  rowMenuActions,
  closeMenu,
  openMenu,
  openRowDetails,
  expectAllEqualsSum,
  expectDetailsDialog,
  rowName,
} from '../../src/admin/AdminDetails';
import { waitForTable } from '../../src/admin/TableTools';
import { knownBug as knownBugAdmin } from '../../src/admin/AdminDetails';
import { bi } from '../../src/admin/adminI18n';

const RUN = String(Date.now()).slice(-6);
const REQUIRED = /required|مطلوب/i;

test.describe('Audiences', () => {
  test('All equals Users + Providers', async ({ list }) => {
    const l = list('audiences');
    await l.goto();
    await expectAllEqualsSum(l, ['user', 'provider']);
  });

  test('row menu offers view details and edit; details opens', async ({ list, page, health }) => {
    const l = list('audiences');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No audiences on staging');
    const id = await rowIdOf(l.rows.first());
    const name = await rowName(l.rows.first());
    const ids = await rowMenuActions(page, l, l.rows.first());
    expect(
      ids.some((x) => x.endsWith('-view-details')),
      ids.join(', '),
    ).toBe(true);
    expect(
      ids.some((x) => x.endsWith('-edit')),
      ids.join(', '),
    ).toBe(true);
    // المنيو لسه مفتوحة ← بندوس "عرض التفاصيل" منها على طول
    await openRowDetails(page, l, l.rows.first());
    // التفاصيل بتفتح في نافذة فوق الجدول (?detailsId=3): الاسم، النوع، العدد المتوقع، الشروط، زرار تعديل
    await expect(page).toHaveURL(new RegExp(`/dashboard/audiences\\?.*detailsId=${id}`));
    await expect(page.getByRole('dialog').getByRole('button', { name: bi('Edit') })).toBeVisible({
      timeout: 45_000,
    });
    await expectDetailsDialog(page, name);
    await health.expectHealthy();
  });

  // "إنشاء جمهور": حفظ فاضي ← رسايل أخطاء ومابيتحفظش ← إلغاء بيرجّع للقايمة
  test('create audience: empty form is rejected and cancel goes back', async ({ page }) => {
    await page.goto('/dashboard/audiences');
    await page.getByTestId('audiences-add-new').click();
    await expect(page).toHaveURL(/\/dashboard\/audiences\/create/);
    await expect(page.getByTestId('audience-form-name')).toBeVisible({ timeout: 45_000 });
    await page.getByTestId('audience-form-submit').click();
    await expect(page.getByText(REQUIRED).first()).toBeVisible();
    await expect(page).toHaveURL(/\/dashboard\/audiences\/create/);
    // نوع المستخدم: عملاء / مقدمو الخدمة بيتبدّلوا
    await page.getByTestId('audience-form-type-provider').click();
    await expect(page.getByTestId('audience-condition-add')).toBeVisible();
    await page.getByTestId('audience-form-cancel').click();
    await expect(page).toHaveURL(/\/dashboard\/audiences$/);
  });
});

test.describe('Campaigns & notifications', () => {
  test('All equals Scheduled + Processing + Sent + Failed + Cancelled', async ({ list }) => {
    const l = list('campaigns');
    await l.goto();
    await expectAllEqualsSum(l, ['scheduled', 'processing', 'sent', 'failed', 'cancelled']);
  });

  // صفحة الحملة: بيانات المراجعة، الجمهور، الملاحظات الداخلية، تاريخ النشاط
  test('campaign details shows review info, audience and activity', async ({ list, page, health }) => {
    const l = list('campaigns');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No campaigns on staging');
    await openRowDetails(page, l, l.rows.first());
    await expect(page.getByTestId('campaign-details-page')).toBeVisible({ timeout: 45_000 });
    for (const tid of [
      'campaign-details-review-information',
      'campaign-details-audience-card',
      'campaign-details-audience-type',
      'campaign-details-internal-note-input',
      'campaign-details-activity-history-card',
    ]) {
      await expect(page.getByTestId(tid), tid).toBeVisible();
    }
    await expect(page.getByTestId('campaign-details-audience-name-link')).not.toBeEmpty();
    await health.expectHealthy();
  });

  // (BUG N16) اسم الجمهور في تفاصيل الحملة (testid "…-audience-name-link") مش لينك – الضغط عليه مابيعملش حاجة
  test('(BUG N16) the audience name in campaign details opens the audience', async ({ list, page }) => {
    test.fail(
      true,
      'N16 – campaign details: audience name is a plain <div>, clicking it does nothing (FE, Low)',
    );
    knownBugAdmin(test.info(), 'N16', 'Campaign details audience name is not clickable');
    const l = list('campaigns');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No campaigns on staging');
    await openRowDetails(page, l, l.rows.first());
    await expect(page.getByTestId('campaign-details-page')).toBeVisible({ timeout: 45_000 });
    await page.getByTestId('campaign-details-audience-name-link').click();
    await expect(page).toHaveURL(/\/dashboard\/audiences(\/\d+|\?.*detailsId=\d+)/, { timeout: 10_000 });
  });

  // "إنشاء حملة": معاينة والفورم فاضي ← رسايل أخطاء ← إلغاء (مفيش إرسال)
  test('create campaign: empty form shows errors and cancel closes (nothing is sent)', async ({ page }) => {
    await page.goto('/dashboard/campaign-notifications');
    await page.getByTestId('campaign-notifications-create-button').click();
    const dlg = page.getByRole('dialog').filter({ has: page.getByTestId('campaign-form-name') });
    await expect(dlg).toBeVisible();
    await dlg.getByTestId('campaign-form-preview').click();
    await expect(dlg.getByText(REQUIRED).first()).toBeVisible();
    // عداد الحروف بيتحدّث مع الكتابة
    await dlg.getByTestId('campaign-form-message-en').fill('QA Auto');
    await expect(dlg).toContainText('7/500');
    await dlg.getByTestId('campaign-form-cancel').click();
    await expect(dlg).toBeHidden();
  });
});

test.describe('Plan subscriptions', () => {
  test('All equals Active + Inactive + Cancelled', async ({ list }) => {
    const l = list('planSubscriptions');
    await l.goto();
    await expectAllEqualsSum(l, ['active', 'inactive', 'cancelled']);
  });

  // منيو الاشتراك: التفاصيل / تغيير / إلغاء (مش بندوس على تغيير أو إلغاء)
  test('row menu offers details, change and cancel', async ({ list, page }) => {
    const l = list('planSubscriptions');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No subscriptions on staging');
    const ids = await rowMenuActions(page, l, l.rows.first());
    for (const a of ['details', 'change', 'cancel']) {
      expect(
        ids.some((x) => x.includes(`plan-subscription-${a}-`)),
        `${a} (got ${ids.join(', ')})`,
      ).toBe(true);
    }
    await closeMenu(page);
  });

  // صفحة الاشتراك: الكود SUB-xxx، المعلومات، المميزات، الفواتير، الاستخدام
  test('subscription details shows code, info, features, invoices and usage', async ({
    list,
    page,
    health,
  }) => {
    const l = list('planSubscriptions');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No subscriptions on staging');
    const id = await rowIdOf(l.rows.first());
    await openRowDetails(page, l, l.rows.first());
    await expect(page).toHaveURL(new RegExp(`/dashboard/plan-subscriptions/${id}$`));
    await expect(page.getByTestId('plan-subscription-details-page')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId('plan-subscription-details-code')).toContainText(/SUB-\d+/);
    for (const tid of [
      'plan-subscription-details-information',
      'plan-subscription-details-features',
      'plan-subscription-details-invoices-table',
      'plan-subscription-details-usage',
    ]) {
      await expect(page.getByTestId(tid), tid).toBeVisible();
    }
    await health.expectHealthy();
  });
});

test.describe('Team (staff)', () => {
  // القايمة فيها موظفين، والتبديل بين "قائمة" و"شبكة" شغال
  test('staff list loads and list / grid views switch', async ({ page, health }) => {
    await page.goto('/dashboard/staff');
    await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 45_000 });
    await page
      .getByRole('button', { name: /^(Grid|شبكة)$/ })
      .filter({ visible: true })
      .first()
      .click();
    await expect(page.locator('tbody tr')).toHaveCount(0, { timeout: 15_000 });
    await page
      .getByRole('button', { name: /^(List|قائمة)$/ })
      .filter({ visible: true })
      .first()
      .click();
    await expect(page.locator('tbody tr').first()).toBeVisible({ timeout: 15_000 });
    await health.expectHealthy();
  });

  // "إضافة موظف": حفظ فاضي ← رسايل الحقول الإجبارية؛ باسورد مش متطابق ← رسالة؛ إلغاء (مفيش موظف بيتعمل)
  test('add staff: required fields and password length are validated', async ({ page }) => {
    await page.goto('/dashboard/staff');
    await page
      .getByRole('button', { name: /add new staff|إضافة موظف جديد/i })
      .filter({ visible: true })
      .first()
      .click();
    const dlg = page.getByRole('dialog').filter({ has: page.locator('input[name="password_confirmation"]') });
    await expect(dlg).toBeVisible();
    await expect(dlg.locator('input[name="name"]')).toBeVisible();
    await dlg.locator('button[type="submit"]').click();
    await expect
      .poll(() => dlg.getByText(REQUIRED).count(), { message: 'required messages', timeout: 10_000 })
      .toBeGreaterThanOrEqual(3);
    // باسورد قصير ← "Password must be at least 8 characters"
    // (رسالة "Passwords do not match" مابتظهرش غير لما باقي الحقول تبقى صح، ومش هنعمل موظف حقيقي عشانها)
    await dlg.locator('input[name="password"]').fill('123');
    await dlg.locator('button[type="submit"]').click();
    await expect(dlg.getByText(bi('Password must be at least 8 characters')).first()).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dlg).toBeHidden();
  });
});

/** صف الدور في الجدول – الجدول بيعرض الاسم بلغة الواجهة، فبندوّر بالإنجليزي أو العربي */
function roleRow(page: Page, name: string | RegExp) {
  return page.locator('tbody tr').filter({ hasText: name });
}

async function deleteRole(page: Page, name: string | RegExp): Promise<void> {
  const row = roleRow(page, name).first();
  await row.locator('button[aria-haspopup="menu"]').last().click();
  await openMenu(page)
    .getByText(/^(Delete|حذف)$/)
    .first()
    .click();
  const confirm = anyDialog(page).filter({ has: page.getByRole('button', { name: /^(Delete|حذف)$/ }) });
  await confirm.getByRole('button', { name: /^(Delete|حذف)$/ }).click();
  await expect(confirm).toBeHidden({ timeout: 30_000 });
  await closeSuccessDialog(page, 5_000).catch(() => undefined);
}

test.describe('Roles', () => {
  test.describe.configure({ mode: 'serial' });
  const ROLE = { en: `QA Auto Role ${RUN}`, ar: `دور تجريبي ${RUN}` };
  const ROLE_NAME = new RegExp(`${ROLE.en}|${ROLE.ar}`);

  test.afterAll(async ({ browser }) => {
    const admin = await openAdminPage(browser);
    await admin.goto('/dashboard/roles');
    await admin.waitForTimeout(3_000);
    for (let i = 0; i < 10; i++) {
      const left = roleRow(admin, /QA Auto Role \d+|دور تجريبي \d+/);
      if (
        !(await left
          .first()
          .isVisible()
          .catch(() => false))
      ) {
        break;
      }
      const name = ((await left.first().innerText()).match(/QA Auto Role \d+|دور تجريبي \d+/) ?? [''])[0];
      await deleteRole(admin, name).catch(() => undefined);
      await admin.reload();
      await admin.waitForTimeout(1_500);
    }
    await admin.context().close();
  });

  // "إضافة دور" فاضي ← "اسم الدور مطلوب"
  test('add role: empty names are required', async ({ page }) => {
    await page.goto('/dashboard/roles/add-role');
    await expect(page.locator('input[name="title_en"]')).toBeVisible({ timeout: 45_000 });
    await page.locator('form button[type="submit"]').click();
    expect(await page.getByText(REQUIRED).count()).toBeGreaterThanOrEqual(2);
    await expect(page).toHaveURL(/add-role/);
  });

  // دور جديد بصلاحية واحدة ← يظهر في القايمة
  test('create a role with one permission → it shows in the list', async ({ page }) => {
    await page.goto('/dashboard/roles/add-role');
    await page.locator('input[name="title_en"]').fill(ROLE.en);
    await page.locator('input[name="title_ar"]').fill(ROLE.ar);
    await page.locator('[name="description_en"]').fill('Created by the automation – safe to delete');
    // أول مجموعة صلاحيات (الموظفين) ← أول صلاحية (عرض)
    await page.locator('form button[aria-controls]').first().click();
    const perm = page.locator('form [role="checkbox"]').first();
    await perm.click();
    await expect(perm).toHaveAttribute('aria-checked', 'true');
    await page.locator('form button[type="submit"]').click();
    await closeSuccessDialog(page, 15_000).catch(() => undefined);
    await page.goto('/dashboard/roles');
    await expect(roleRow(page, ROLE_NAME).first()).toBeVisible({ timeout: 45_000 });
  });

  // "تعديل" بيفتح الدور بنفس الاسم
  test('edit role opens with the saved names', async ({ page }) => {
    await page.goto('/dashboard/roles');
    const row = roleRow(page, ROLE_NAME).first();
    await expect(row).toBeVisible({ timeout: 45_000 });
    await row.locator('button[aria-haspopup="menu"]').last().click();
    await openMenu(page)
      .getByText(/^(Edit|تعديل)$/)
      .first()
      .click();
    await expect(page).toHaveURL(/edit-role/);
    await expect(page.locator('input[name="title_en"]')).toHaveValue(ROLE.en, { timeout: 45_000 });
    await expect(page.locator('input[name="title_ar"]')).toHaveValue(ROLE.ar);
  });

  // حذف الدور ← يختفي من القايمة
  test('delete the role → it disappears from the list', async ({ page }) => {
    await page.goto('/dashboard/roles');
    await expect(roleRow(page, ROLE_NAME).first()).toBeVisible({ timeout: 45_000 });
    await deleteRole(page, ROLE_NAME);
    await page.reload();
    await waitForTable(page);
    await expect(roleRow(page, ROLE_NAME)).toHaveCount(0, { timeout: 30_000 });
  });
});
