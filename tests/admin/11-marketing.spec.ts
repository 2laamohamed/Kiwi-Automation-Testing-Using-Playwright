// تستات الأدمن – التسويق: الكوبونات واللافتات.
// مفيش كوبون ولا لافتة بتتعمل فعلاً (الكوبونات مالهاش حذف من الأدمن): بنتست الفورم والـ validation والإلغاء،
// وصفحة تفاصيل كوبون موجود.
import { test, expect } from '../../src/admin/fixtures';
import {
  rowIdOf,
  rowMenuActions,
  closeMenu,
  openRowDetails,
  expectAllEqualsSum,
  knownBug,
} from '../../src/admin/AdminDetails';
import { bi } from '../../src/admin/adminI18n';

test.describe('Coupons', () => {
  // تابين للمالك: كوبونات الإدارة وكوبونات المتاجر
  test('owner tabs switch between Admin and Store coupons', async ({ list, page }) => {
    const l = list('coupons');
    await l.goto();
    const admin = page.getByTestId('coupons-owner-tab-admin');
    const store = page.getByTestId('coupons-owner-tab-store');
    await expect(admin).toHaveAttribute('aria-selected', 'true');
    await store.click();
    await expect(store).toHaveAttribute('aria-selected', 'true');
    await expect(page).toHaveURL(/owner_type%5D=store|owner_type\]=store/);
    await expect(page.getByTestId('coupons-currency-filter')).toBeVisible();
    await admin.click();
    await expect(admin).toHaveAttribute('aria-selected', 'true');
  });

  test('All equals Active + Inactive + Expired', async ({ list }) => {
    const l = list('coupons');
    await l.goto();
    await expectAllEqualsSum(l, ['active', 'inactive', 'expired']);
  });

  // "إنشاء كوبون": Next والفورم فاضي ← رسايل الحقول الإجبارية ومانتقلش للخطوة التانية ← إلغاء بيقفل
  test('create coupon: empty step 1 shows required errors and cancel closes', async ({ page }) => {
    await page.goto('/dashboard/coupons');
    await expect(page.getByTestId('coupons-page')).toBeVisible({ timeout: 45_000 });
    await page.getByTestId('coupons-add-new').click();
    const dlg = page.getByRole('dialog').filter({ has: page.getByTestId('coupon-form-code') });
    await expect(dlg).toBeVisible();
    await dlg.getByTestId('coupon-form-next').click();
    await expect(dlg.getByText(bi('Coupon code is required'))).toBeVisible();
    await expect(dlg.getByText(bi('Discount value must be greater than 0'))).toBeVisible();
    await expect(dlg.getByText(bi('Start date is required')).first()).toBeVisible();
    await expect(dlg.getByTestId('coupon-form-code')).toBeVisible();
    await dlg.getByTestId('coupon-form-cancel').click();
    await expect(dlg).toBeHidden();
  });

  // "ينطبق على": الكل / المواعيد / الطلبات
  test('create coupon: "Applies to" offers All, Appointments and Orders', async ({ page }) => {
    await page.goto('/dashboard/coupons');
    await page.getByTestId('coupons-add-new').click();
    const dlg = page.getByRole('dialog').filter({ has: page.getByTestId('coupon-form-code') });
    await dlg.getByTestId('coupon-form-applies-to').click();
    await expect(page.getByRole('option')).toHaveCount(3);
    await page.keyboard.press('Escape');
    await dlg.getByTestId('coupon-form-cancel').click();
    await expect(dlg).toBeHidden();
  });

  test('row menu offers view details and edit', async ({ list, page }) => {
    const l = list('coupons');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No admin coupons on staging');
    const ids = await rowMenuActions(page, l, l.rows.first());
    expect(
      ids.some((id) => id.endsWith('-view-details')),
      ids.join(', '),
    ).toBe(true);
    expect(
      ids.some((id) => id.endsWith('-edit')),
      ids.join(', '),
    ).toBe(true);
    await closeMenu(page);
  });

  // صفحة تفاصيل الكوبون: المعلومات، تفصيل القيمة، الاستخدام، المؤهلين، وزرار تعديل
  test('coupon details shows information, value breakdown, usage and eligibility', async ({
    list,
    page,
    health,
  }) => {
    const l = list('coupons');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No admin coupons on staging');
    const row = l.rows.first();
    const id = await rowIdOf(row);
    await openRowDetails(page, l, row);
    await expect(page).toHaveURL(new RegExp(`/dashboard/coupons/${id}$`));
    await expect(page.getByTestId('coupon-details-page')).toBeVisible({ timeout: 45_000 });
    for (const tid of [
      'coupon-information',
      'coupon-value-breakdown',
      'coupon-usage-history',
      'coupon-usage-statistics',
      'coupon-eligibility',
      'coupon-details-edit',
      `status-toggle-switch-${id}`,
    ]) {
      await expect(page.getByTestId(tid), tid).toBeVisible();
    }
    await health.expectHealthy();
  });

  // (BUG R6) كوبون متجر على خدمة واحدة بيظهر في القايمة "ينطبق على: الكل"
  // بيدوّر على أي كوبون متجر اسمه فيه COUPON_SINGLE_SERVICE_CODE (الافتراضي QAREG2411) – لو مش موجود بيتعمل skip
  test('(BUG R6) a store coupon for one service is not listed as "Applies to: All"', async ({
    list,
    page,
  }) => {
    test.fail(true, 'R6 – single-service store coupon shows "Applies to: All" (FE + BE)');
    knownBug(test.info(), 'R6', 'Store coupon for one service is listed as "Applies to: All"');
    const code = process.env.COUPON_SINGLE_SERVICE_CODE || 'QAREG2411';
    const l = list('coupons');
    await l.goto();
    await page.getByTestId('coupons-owner-tab-store').click();
    await l.searchFor(code);
    const row = l.row(code).first();
    if (!(await row.isVisible().catch(() => false))) {
      test.skip(
        true,
        `store coupon ${code} not found – make a store coupon for ONE service and set COUPON_SINGLE_SERVICE_CODE`,
      );
    }
    await expect(row).not.toContainText(/Applies to:\s*All|ينطبق على:\s*الكل/);
  });
});

test.describe('Banners', () => {
  test('All equals Active + Inactive', async ({ list }) => {
    const l = list('banners');
    await l.goto();
    await expectAllEqualsSum(l, ['active', 'inactive']);
  });

  // "إضافة لافتة": حفظ والفورم فاضي ← رسايل الحقول الإجبارية ← إلغاء
  test('add banner: empty form shows required errors and cancel closes', async ({ page }) => {
    await page.goto('/dashboard/banners');
    await expect(page.getByTestId('banners-page')).toBeVisible({ timeout: 45_000 });
    await page.getByTestId('banners-add-new').click();
    const dlg = page.getByRole('dialog').filter({ has: page.getByTestId('banner-form-submit') });
    await expect(dlg).toBeVisible();
    await expect(dlg.getByTestId('banner-form-image-input')).toBeAttached();
    await dlg.getByTestId('banner-form-submit').click();
    await expect(dlg.getByText(bi('Target type is required'))).toBeVisible();
    await expect(dlg, 'empty banner must not be saved').toBeVisible();
    await dlg.getByRole('button', { name: /^(Cancel|إلغاء)$/ }).click();
    await expect(dlg).toBeHidden();
  });

  // نوع الهدف فيه اختيارات
  test('add banner: target type has options', async ({ page }) => {
    await page.goto('/dashboard/banners');
    await page.getByTestId('banners-add-new').click();
    const dlg = page.getByRole('dialog').filter({ has: page.getByTestId('banner-form-submit') });
    await dlg.getByTestId('banner-form-target-type').click();
    await expect(page.getByRole('option').first()).toBeVisible();
    expect(await page.getByRole('option').count()).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
  });

  test('row menu offers edit and delete', async ({ list, page }) => {
    const l = list('banners');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No banners on staging');
    const ids = await rowMenuActions(page, l, l.rows.first());
    expect(
      ids.some((id) => id.endsWith('-edit')),
      ids.join(', '),
    ).toBe(true);
    expect(
      ids.some((id) => id.endsWith('-delete')),
      ids.join(', '),
    ).toBe(true);
    await closeMenu(page);
  });

  // "ترتيب" بيفتح شاشة/نافذة ترتيب اللافتات
  test('arrangement opens', async ({ page, health }) => {
    await page.goto('/dashboard/banners');
    await page.getByTestId('banners-arrangement-action').click();
    await expect(
      page.getByRole('dialog').or(page.locator('[data-testid*="arrangement"]')).first(),
    ).toBeVisible();
    await health.expectHealthy();
  });
});
