// تستات الإعدادات في الأدمن /dashboard/settings
// الرسوم (الطلبات والمواعيد) والضريبة متثبتين صفر على staging عن قصد:
// التست بيغيّر قيمة مصر لـ 5، يتأكد إنها اتحفظت، وبيرجّعها صفر في الآخر (حتى لو التست وقع).
import { test, expect, openAdminPage } from '../../src/admin/fixtures';
import { FeeSettings, FeeKind } from '../../src/admin/AdminPages';
import { both, DATA } from '../../src/admin/adminI18n';

/** مصر في اللغتين (الجدول ده لسه بيعرض أسامي الدول بالإنجليزي حتى في العربي – باج N15) */
const EGYPT = both(DATA.egypt);

test.describe('Settings overview', () => {
  // صفحة الإعدادات فيها الكروت الست: الحد الأدنى للسحب، رسوم الطلبات، رسوم المواعيد، الضريبة، الدعم، القانوني
  test('overview shows all settings cards', async ({ page }) => {
    await page.goto('/dashboard/settings');
    for (const k of [
      'minimum-withdrawal',
      'order-service-fee',
      'appointment-service-fee',
      'vat-settings',
      'support-info',
      'legal-privacy',
    ]) {
      await expect(page.getByTestId(`settings-overview-card-${k}`)).toBeVisible({ timeout: 45_000 });
      await expect(page.getByTestId(`settings-overview-card-${k}-action`)).toBeVisible();
    }
  });

  // الحد الأدنى للسحب: خانة رقم لكل دولة (مصر / السعودية / الإمارات) بقيمة أكبر من صفر – التست مش بيغيّرها
  test('minimum withdrawal has a positive amount per country (read only)', async ({ page }) => {
    await page.goto('/dashboard/settings/minimum-withdrawal');
    const amounts = page.locator('input[name^="items."][name$=".amount"]');
    await expect(amounts.first()).toBeVisible({ timeout: 45_000 });
    expect(await amounts.count()).toBeGreaterThanOrEqual(3);
    for (const v of await amounts.evaluateAll((els) =>
      els.map((e) => Number((e as HTMLInputElement).value)),
    )) {
      expect(v).toBeGreaterThan(0);
    }
  });

  // بيانات الدعم: تليفون وإيميل صحيح وواتساب – التست مش بيغيّرها
  test('support information has a phone, a valid email and WhatsApp (read only)', async ({ page }) => {
    await page.goto('/dashboard/settings/support-information');
    await expect(page.getByTestId('support-information-settings-form')).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('input[name="phone"]')).not.toHaveValue('');
    await expect(page.locator('input[name="email"]')).toHaveValue(/^[^@\s]+@[^@\s]+\.[^@\s]+$/);
    await expect(page.locator('input[name="whatsApp"]')).not.toHaveValue('');
  });

  // الشروط والخصوصية: الصفحة بتفتح
  test('legal & privacy page opens', async ({ page, health }) => {
    await page.goto('/dashboard/settings/legal-privacy');
    await expect(page.getByTestId('dashboard-header-title')).toBeVisible({ timeout: 45_000 });
    await health.expectHealthy();
  });
});

const FEES: Array<{ kind: FeeKind; title: string }> = [
  { kind: 'vat', title: 'VAT' },
  { kind: 'order', title: 'Order service fee' },
  { kind: 'appointment', title: 'Appointment service fee' },
];

for (const { kind, title } of FEES) {
  test.describe(`Settings – ${title}`, () => {
    // ضمان: القيمة بترجع صفر في الآخر حتى لو التست وقع في النص
    test.afterAll(async ({ browser }) => {
      const page = await openAdminPage(browser);
      const fee = new FeeSettings(page, kind);
      await fee.goto();
      if ((await fee.value(EGYPT)) !== 0) {
        await fee.set(EGYPT, '0');
      }
      await page.context().close();
    });

    // الجدول فيه مصر والسعودية والإمارات، والقيمة الحالية صفر (مقصودة)
    test('lists Egypt, Saudi Arabia and UAE – current value is 0', async ({ page }) => {
      const fee = new FeeSettings(page, kind);
      await fee.goto();
      for (const c of [DATA.egypt, DATA.saudi, DATA.uae]) {
        await expect(fee.row(both(c))).toBeVisible();
      }
      expect(await fee.value(EGYPT)).toBe(0);
    });

    // تغيير قيمة مصر لـ 5 ← تتحفظ وتظهر 5 ← ترجع صفر وتظهر صفر
    test('change Egypt to 5 → saved → back to 0', async ({ page }) => {
      const fee = new FeeSettings(page, kind);
      await fee.goto();
      await fee.set(EGYPT, '5');
      expect(await fee.value(EGYPT), 'after setting 5').toBe(5);
      await fee.set(EGYPT, '0');
      expect(await fee.value(EGYPT), 'after restoring 0').toBe(0);
    });
  });
}
