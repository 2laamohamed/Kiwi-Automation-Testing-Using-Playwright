// تستات الخطط والاشتراكات في الأدمن.
// قرار المنتج (علا 26-11): staging فيه الخطة المجانية بس ومش هنزوّد خطط بفلوس، فتستات الخطة المدفوعة
// مش بتشتغل في الرن العادي – تشغيلها بس لما تطلبيها: RUN_PAID_PLANS=true
// القرار الحالي: على staging خطة واحدة بس (المجانية). التستات بتعمل خطة تجريبية "QA Auto Plan"
// وبتمسحها في الآخر (حتى لو تست وقع) عشان الخطة المجانية تفضل لوحدها.
import { test, expect, openAdminPage } from '../../src/admin/fixtures';
import { PlansAdmin } from '../../src/admin/AdminPages';
import { bi, both, DATA } from '../../src/admin/adminI18n';

const RUN = String(Date.now()).slice(-6);
const PLAN = {
  en: `QA Auto Plan ${RUN}`,
  ar: `خطة تجريبية ${RUN}`,
  monthly: '100',
  yearly: '1000',
  branches: '20',
  workers: '20',
};

test.describe('Plans', () => {
  test.describe.configure({ mode: 'serial' });
  let id = 0;

  test.afterAll(async ({ browser }) => {
    const page = await openAdminPage(browser);
    await new PlansAdmin(page).cleanupQa().catch(() => undefined);
    await page.context().close();
  });

  // الخطة المجانية موجودة: "Free" – 10 فروع / 10 عمال – Active – في مصر والسعودية والإمارات
  test('the Free plan is listed (10 branches / 10 workers, active in all countries)', async ({ page }) => {
    const plans = new PlansAdmin(page);
    await plans.goto();
    const free = plans.card(bi('Free', { exact: false, extra: ['مجاني'] })).first();
    await expect(free).toContainText(/10\s*(Branches|الفروع|فروع)/);
    await expect(free).toContainText(/10\s*(Workers|العمال|عمال)/);
    await expect(free).toContainText(bi('Active', { exact: false }));
    for (const c of [DATA.egypt, DATA.saudi, DATA.uae]) {
      await expect(free).toContainText(both(c));
    }
  });

  // الحفظ من غير ما نفعّل دولة: المتوقع رسالة "Enable at least one country and enter valid pricing"
  test('a plan cannot be saved without a country and pricing', async ({ page }) => {
    const plans = new PlansAdmin(page);
    await plans.goto();
    await plans.openCreate();
    await plans.dialog.getByTestId('plan-form-title-en').fill(PLAN.en);
    await plans.dialog.getByTestId('plan-form-title-ar').fill(PLAN.ar);
    await plans.dialog.getByTestId('plan-form-create-submit').click();
    await expect(plans.dialog.getByTestId('plan-form-countries-error')).toContainText(
      bi('Enable at least one country', { contains: true }),
    );
    await plans.dialog.getByTestId('plan-form-create-cancel').click();
  });

  // إضافة خطة مدفوعة في مصر (100 شهري / 1000 سنوي) وحدودها 20 فرع / 20 عامل من الـ Features Matrix
  test('create a paid plan for Egypt with limits from the features matrix', async ({ page }) => {
    test.skip(
      process.env.RUN_PAID_PLANS !== 'true',
      'Paid plans are off on staging (product decision) – RUN_PAID_PLANS=true to run',
    );
    const plans = new PlansAdmin(page);
    await plans.goto();
    id = await plans.create(PLAN);
    const card = page.getByTestId(`plan-card-${id}`);
    await expect(card).toContainText(PLAN.en);
    await expect(card).toContainText(/20\s*(Branches|الفروع|فروع)/);
    await expect(card).toContainText(/20\s*(Workers|العمال|عمال)/);
    await expect(card).toContainText(both(DATA.egypt));
  });

  // الأسعار في الكارت: شهري "100 L.E / mo"، سنوي "1000 L.E / yr" ونسبة التوفير = 100 − (1000 ÷ 1200 × 100) ≈ 17%
  test('monthly / yearly prices and the yearly saving on the card', async ({ page }) => {
    test.skip(
      process.env.RUN_PAID_PLANS !== 'true',
      'Paid plans are off on staging (product decision) – RUN_PAID_PLANS=true to run',
    );
    const plans = new PlansAdmin(page);
    await plans.goto();
    const card = page.getByTestId(`plan-card-${id}`);
    await page.getByTestId('plans-billing-monthly').click();
    await expect(card).toContainText(/100\s*L\.E\s*\/\s*mo/);
    await page.getByTestId('plans-billing-yearly').click();
    await expect(card).toContainText(/1000\s*L\.E\s*\/\s*yr/);
    const saving = Math.round(100 - (Number(PLAN.yearly) / (Number(PLAN.monthly) * 12)) * 100);
    await expect(card).toContainText(`Save ${saving}%`);
  });

  // مسح الخطة التجريبية: "Plan Deleted" والكارت بيختفي والمجانية بتفضل
  test('delete the test plan', async ({ page }) => {
    test.skip(
      process.env.RUN_PAID_PLANS !== 'true',
      'Paid plans are off on staging (product decision) – RUN_PAID_PLANS=true to run',
    );
    const plans = new PlansAdmin(page);
    await plans.goto();
    await plans.remove(id);
    await expect(plans.card('Free').first()).toBeVisible();
  });
});

// شاشة الاشتراكات: الجدول بيفتح والتابات (All / Active / Inactive / Cancelled) عليها أرقام، و All = مجموع الباقي
test('subscriptions: All equals Active + Inactive + Cancelled', async ({ list }) => {
  const subs = list('planSubscriptions');
  await subs.goto();
  const all = await subs.tabCount('all');
  const parts =
    (await subs.tabCount('active')) + (await subs.tabCount('inactive')) + (await subs.tabCount('cancelled'));
  expect(all, 'All vs Active + Inactive + Cancelled').toBe(parts);
});
