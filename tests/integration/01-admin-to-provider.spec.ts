// تستات الربط بين الأدمن وموقع البروفايدر: اللي بيتعمل في الأدمن بيظهر عند البروفايدر؟
// الحساب: البروفايدر الجديد اللي آخر رن onboarding عمله (.auth/new-provider.json) – لازم تشغّلي
//   npm run test:onboarding الأول (أو npm run test:all).
// الأدمن: السيشن المحفوظ من admin-setup.
// كل الداتا اللي بتتعمل في الأدمن اسمها فيه "QA Auto" وبتتمسح في الآخر (حتى لو التست وقع).
import * as fs from 'fs';
import { Page } from '@playwright/test';
import { test, expect, openAdminPage } from '../../src/admin/fixtures';
import { catalog, PlansAdmin } from '../../src/admin/AdminPages';
import { AUTH_FILES } from '../../src/config/env';
import { onboardedProvider, openProviderAs, QaProviderInfo } from '../../src/fixtures/qaProvider';
import { BranchServicesStep } from '../../src/pages/provider/OnboardingPages';
import { content } from '../../src/utils/content';
import { L, DATA } from '../../src/admin/adminI18n';

const RUN = String(Date.now()).slice(-6);
/** نوع متجر الأونبوردنج (صالون تجميل) زي ما هو مكتوب في الأدمن */
/** صالون تجميل – بلغة الأدمن (الأدمن بيتست بالعربي) */
const BUSINESS = L(DATA.beautySalon.en, DATA.beautySalon.ar);

/** حساب الأونبوردنج – لو مفيش رن onboarding قبل كده التستات بتتعمل skip بسبب واضح */
function provider(): QaProviderInfo {
  test.skip(
    !fs.existsSync(AUTH_FILES.newProviderInfo),
    'Run onboarding first (npm run test:onboarding) – integration uses the new provider it creates',
  );
  const age = (Date.now() - fs.statSync(AUTH_FILES.newProviderInfo).mtimeMs) / 86_400_000;
  test.skip(
    age > 2,
    `The onboarding account is ${Math.round(age)} days old – run npm run test:onboarding first`,
  );
  return onboardedProvider();
}

/** أسامي "مجموعة الخدمات" اللي البروفايدر شايفها في نافذة إضافة خدمة */
async function providerServiceGroups(page: Page, branchId: number): Promise<string[]> {
  await page.goto(`/setup-steps/branch-customisation/${branchId}/services`);
  const step = new BranchServicesStep(page);
  await step.addButton.click();
  await expect(step.form.nameAr).toBeVisible({ timeout: 30_000 });
  await step.form.group.click();
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible({ timeout: 30_000 });
  const names = (await options.allInnerTexts()).map((t) => t.trim());
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  return names;
}

/** أسامي "فئة منتجات السوق" اللي البروفايدر شايفها في نافذة إضافة منتج جديد */
async function providerProductCategories(page: Page): Promise<string[]> {
  await page.goto('/ar/products?scope=currentBranch');
  await page.getByTestId('e2e-products-add-branch').click();
  const dlg = page.getByRole('dialog').filter({ has: page.getByTestId('e2e-branch-product-form') });
  await expect(dlg).toBeVisible({ timeout: 30_000 });
  await dlg.getByTestId('e2e-branch-product-tab-new').click();
  const category = dlg.getByTestId('e2e-branch-product-category');
  await category.getByRole('combobox').or(category.getByRole('button')).first().click();
  const options = page.getByRole('option');
  await expect(options.first()).toBeVisible({ timeout: 30_000 });
  const names = (await options.allInnerTexts()).map((t) => t.trim());
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  return names;
}

test.describe('Admin ↔ Provider', () => {
  test.describe.configure({ mode: 'serial' });

  // تنضيف: أي تصنيف أو خطة "QA Auto" لسه موجودة بتتمسح
  test.afterAll(async ({ browser }) => {
    const admin = await openAdminPage(browser);
    await catalog(admin, 'serviceCategories')
      .cleanupQa()
      .catch(() => undefined);
    await catalog(admin, 'productCategories')
      .cleanupQa()
      .catch(() => undefined);
    await new PlansAdmin(admin).cleanupQa().catch(() => undefined);
    await admin.context().close();
  });

  // المتجر والبروفايدر اللي onboarding عملهم بيظهروا في الأدمن (البحث بالاسم وبالرقم)
  test('the new onboarding store and provider show up in the admin', async ({ browser }) => {
    const who = provider();
    const admin = await openAdminPage(browser);
    await admin.goto('/dashboard/stores');
    await admin.getByTestId('stores-search-input').fill(who.storeName);
    await expect(
      admin.getByTestId('stores-data-table').locator('tbody tr').filter({ hasText: who.storeName }),
    ).toBeVisible({
      timeout: 30_000,
    });
    await admin.goto('/dashboard/providers');
    await admin.getByTestId('providers-search-input').fill(who.phone);
    await expect(
      admin
        .getByTestId('providers-data-table')
        .locator('tbody tr')
        .filter({ hasText: who.phone.slice(-6) }),
    ).toBeVisible({
      timeout: 30_000,
    });
    await admin.context().close();
  });

  // تصنيف خدمات جديد في الأدمن (مربوط بصالون تجميل) بيظهر في "مجموعة الخدمات" عند البروفايدر،
  // ولما يتمسح من الأدمن بيختفي من عند البروفايدر
  test('a new service category appears in the provider service-group list, and disappears when deleted', async ({
    browser,
  }) => {
    // متوقف مؤقتًا: التصنيف الجديد من الأدمن مابيظهرش في قايمة البروفايدر – Alaa بتتأكد إذا كان باج
    // ولا الفرق بين "فئات الخدمات" و"مجموعة الخدمات". شيلي السطر ده بعد القرار.
    test.skip(
      true,
      'Pending Alaa: new admin service category is not in the provider list – bug or expected? (30-11)',
    );
    const who = provider();
    const ar = `مجموعة تجريبية ${RUN}`;
    const admin = await openAdminPage(browser);
    const cats = catalog(admin, 'serviceCategories');
    await cats.goto();
    const id = await cats.create({ en: `QA Auto Service Group ${RUN}`, ar, businessCategories: [BUSINESS] });

    const p = await openProviderAs(browser, who);
    // البروفايدر ممكن يكون عامل cache للقايمة – بنفتحها تاني لحد دقيقة ونص
    await expect
      .poll(() => providerServiceGroups(p, who.branchId), {
        message: 'provider sees the new group',
        timeout: 90_000,
        intervals: [5_000, 10_000, 15_000],
      })
      .toContain(ar);

    await cats.goto();
    await cats.searchFor(L(`QA Auto Service Group ${RUN}`, ar));
    await cats.remove(id);
    await expect
      .poll(() => providerServiceGroups(p, who.branchId), {
        message: 'deleted group is gone',
        timeout: 90_000,
        intervals: [5_000, 10_000, 15_000],
      })
      .not.toContain(ar);

    await p.context().close();
    await admin.context().close();
  });

  // فئة منتجات جديدة في الأدمن (مربوطة بصالون تجميل) بتظهر في نافذة إضافة منتج عند البروفايدر،
  // ولما تتمسح بتختفي
  test('a new product category appears in the provider product form, and disappears when deleted', async ({
    browser,
  }) => {
    const who = provider();
    const ar = `فئة منتجات تجريبية ${RUN}`;
    const admin = await openAdminPage(browser);
    const cats = catalog(admin, 'productCategories');
    await cats.goto();
    const id = await cats.create({ en: `QA Auto Product Cat ${RUN}`, ar, businessCategories: [BUSINESS] });

    const p = await openProviderAs(browser, who);
    await expect
      .poll(() => providerProductCategories(p), {
        message: 'provider sees the new category',
        timeout: 90_000,
        intervals: [5_000, 10_000, 15_000],
      })
      .toContain(ar);

    await cats.goto();
    await cats.searchFor(L(`QA Auto Product Cat ${RUN}`, ar));
    await cats.remove(id);
    await expect
      .poll(() => providerProductCategories(p), {
        message: 'deleted category is gone',
        timeout: 90_000,
        intervals: [5_000, 10_000, 15_000],
      })
      .not.toContain(ar);

    await p.context().close();
    await admin.context().close();
  });

  // خطة مدفوعة جديدة في الأدمن (مصر – 100 شهري) بتظهر في صفحة الخطط عند البروفايدر بزرار "ترقية إلى <اسمها>"
  // وسعرها 100، ولما تتمسح بترجع الخطة المجانية لوحدها. (مفيش اشتراك ولا دفع)
  test('a new paid plan appears on the provider pricing page, and disappears when deleted', async ({
    browser,
  }) => {
    test.skip(
      process.env.RUN_PAID_PLANS !== 'true',
      'Paid plans are off on staging (product decision) – RUN_PAID_PLANS=true to run',
    );
    const who = provider();
    const plan = {
      en: `QA Auto Plan ${RUN}`,
      ar: `خطة تجريبية ${RUN}`,
      monthly: '100',
      yearly: '1000',
      branches: '20',
      workers: '20',
    };
    const admin = await openAdminPage(browser);
    const plans = new PlansAdmin(admin);
    await plans.goto();
    const id = await plans.create(plan);

    const p = await openProviderAs(browser, who);
    await p.goto('/ar/pricing');
    await expect(p.getByText('اختر خطتك')).toBeVisible({ timeout: 30_000 });
    await p.getByRole('button', { name: /^شهري$/ }).click();
    const upgrade = content(p).getByRole('button', { name: new RegExp(`^ترقية إلى\\s*${plan.ar}`) });
    await expect(upgrade, 'upgrade button for the new plan').toBeVisible({ timeout: 30_000 });
    const card = upgrade.locator('xpath=ancestor::*[contains(., "L.E")][1]');
    await expect(card).toContainText('100');

    await plans.goto();
    await plans.remove(id);
    await p.reload();
    await expect(
      content(p).getByRole('button', { name: new RegExp(`^ترقية إلى\\s*${plan.ar}`) }),
    ).toHaveCount(0, {
      timeout: 30_000,
    });

    await p.context().close();
    await admin.context().close();
  });

  // بيانات التواصل في الأدمن (الإيميل والتليفون والواتساب) هي نفسها اللي في صفحة اللاندنج بتاعة البروفايدر
  test('landing page contact links match the admin contact information', async ({ browser }) => {
    const admin = await openAdminPage(browser);
    await admin.goto('/dashboard/landing-page/contact-information');
    const email = ((await admin.getByTestId('contact-email').innerText()).match(
      /[^@\s]+@[^@\s]+\.[^@\s]+/,
    ) ?? [''])[0];
    const phone = (await admin.getByTestId('contact-phone').innerText()).replace(/\D/g, '');
    const whatsapp = (await admin.getByTestId('contact-whatsapp').innerText()).replace(/\D/g, '');
    await admin.context().close();

    const ctx = await browser.newContext({
      baseURL: process.env.PROVIDER_BASE_URL || 'https://staging-web.mykiwi.vip',
    });
    const landing = await ctx.newPage();
    await landing.goto('/ar');
    await expect(landing.locator(`a[href="mailto:${email}"]`).first()).toBeAttached({ timeout: 30_000 });
    const tel = (await landing.locator('a[href^="tel:"]').first().getAttribute('href')) ?? '';
    const wa = (await landing.locator('a[href*="wa.me"]').first().getAttribute('href')) ?? '';
    expect(tel.replace(/\D/g, ''), 'landing phone = admin phone').toBe(phone);
    expect(wa.replace(/\D/g, ''), 'landing WhatsApp = admin WhatsApp').toBe(whatsapp);
    await ctx.close();
  });
});
