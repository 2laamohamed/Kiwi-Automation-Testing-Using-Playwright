// تستات الربط: الداتا اللي البروفايدر عملها في موقعه بتظهر صح في الأدمن ومربوطة ببعض.
// الحساب: البروفايدر الجديد اللي آخر رن onboarding عمله (.auth/new-provider.json):
//   متجر + فرع + خدمتين + عامل تاني + منتج بصورة – لازم npm run test:onboarding يتشغّل الأول.
// قراءة بس في الأدمن – مفيش تعديل على حساب الأونبوردنج (تستات البروفايدر بتكمّل عليه).
import * as fs from 'fs';
import { Page } from '@playwright/test';
import { test, expect, openAdminPage } from '../../src/admin/fixtures';
import { AdminList } from '../../src/admin/AdminPages';
import { AUTH_FILES } from '../../src/config/env';
import { waitForTable, query } from '../../src/admin/TableTools';

type Info = {
  phone: string;
  storeId: number;
  branchId: number;
  storeName: string;
  branchName: string;
  service?: { nameAr: string; nameEn: string };
  service2?: { nameAr: string; nameEn: string };
  worker2?: string;
  product?: { nameAr: string; nameEn: string };
};

function info(): Info {
  test.skip(
    !fs.existsSync(AUTH_FILES.newProviderInfo),
    'Run onboarding first (npm run test:onboarding) – this uses the provider it creates',
  );
  const age = (Date.now() - fs.statSync(AUTH_FILES.newProviderInfo).mtimeMs) / 86_400_000;
  test.skip(
    age > 2,
    `The onboarding account is ${Math.round(age)} days old – run npm run test:onboarding first`,
  );
  const i = JSON.parse(fs.readFileSync(AUTH_FILES.newProviderInfo, 'utf8')) as Info;
  test.skip(!i.storeId || !i.branchId, 'The last onboarding run did not create the store / branch');
  return i;
}

/** الاسم بالعربي أو بالإنجليزي (الأدمن ممكن يعرض أي واحد فيهم) */
function either(n: { nameAr: string; nameEn: string }): RegExp {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`${esc(n.nameAr)}|${esc(n.nameEn)}`);
}

/** بيفتح لينك سريع من صفحة الفرع ويرجّع نص كل الصفوف */
async function quickLinkRows(admin: Page, branchId: number, q: string, pageKey: string): Promise<string> {
  await admin.goto(`/dashboard/branches/${branchId}`);
  await admin.getByTestId(`quick-navigation-${q}`).click();
  await expect(admin.getByTestId(`${pageKey}-page`)).toBeVisible({ timeout: 45_000 });
  await waitForTable(admin);
  expect(query(admin), `${q} filtered by branch`).toContain(`filter[branch_id]=${branchId}`);
  return (await admin.locator('tbody tr[data-testid]').allInnerTexts()).join('\n');
}

test.describe('Provider data ↔ Admin', () => {
  // فرع الأونبوردنج في الأدمن: نفس الاسم، ومربوط بمتجر الأونبوردنج
  test('the onboarding branch shows in admin with its name and store', async ({ browser }) => {
    const i = info();
    const admin = await openAdminPage(browser);
    await admin.goto(`/dashboard/branches/${i.branchId}`);
    await expect(admin.getByTestId('dashboard-header-title')).toBeVisible({ timeout: 45_000 });
    await expect(admin.locator('body')).toContainText(i.branchName);
    // في قايمة الفروع: البحث باسم الفرع ← الصف فيه لينك المتجر الصح
    const l = new AdminList(admin, 'branches', '/dashboard/branches');
    await l.goto();
    await l.searchFor(i.branchName);
    const row = l.row(i.branchName).first();
    await expect(row).toBeVisible({ timeout: 45_000 });
    await expect(row.locator(`a[href="/dashboard/stores/${i.storeId}"]`).first()).toBeVisible();
    await admin.context().close();
  });

  // خدمات الفرع في الأدمن = الخدمتين اللي البروفايدر ضافهم
  test('the provider services show under the branch in admin', async ({ browser }) => {
    const i = info();
    test.skip(!i.service, 'onboarding did not save the service');
    const admin = await openAdminPage(browser);
    const text = await quickLinkRows(admin, i.branchId, 'services', 'services');
    expect(text).toMatch(either(i.service!));
    if (i.service2) {
      expect(text).toMatch(either(i.service2));
    }
    await admin.context().close();
  });

  // منتجات الفرع في الأدمن فيها المنتج اللي البروفايدر ضافه
  test('the provider product shows under the branch in admin', async ({ browser }) => {
    const i = info();
    test.skip(!i.product, 'onboarding did not save the product');
    const admin = await openAdminPage(browser);
    const text = await quickLinkRows(admin, i.branchId, 'products', 'products');
    expect(text).toMatch(either(i.product!));
    await admin.context().close();
  });

  // عمال الفرع في الأدمن فيهم العامل التاني اللي البروفايدر ضافه، وكلهم مربوطين بالمتجر الصح
  test('the provider workers show under the branch in admin', async ({ browser }) => {
    const i = info();
    test.skip(!i.worker2, 'onboarding did not save the second worker');
    const admin = await openAdminPage(browser);
    const text = await quickLinkRows(admin, i.branchId, 'workers', 'workers');
    expect(text).toContain(i.worker2!.replace(/^QA\s+/, ''));
    for (const row of await admin.locator('tbody tr[data-testid]').all()) {
      await expect(row.locator(`a[href="/dashboard/stores/${i.storeId}"]`).first()).toBeVisible();
    }
    await admin.context().close();
  });

  // مقدم الخدمة في الأدمن: البحث بالرقم ← صفحة التفاصيل فيها الخطة المجانية واللينكات السريعة
  test('the provider details in admin show the Free plan', async ({ browser }) => {
    const i = info();
    const admin = await openAdminPage(browser);
    const l = new AdminList(admin, 'providers', '/dashboard/providers');
    await l.goto();
    await l.searchFor(i.phone);
    const row = l.rows.first();
    await expect(row).toBeVisible({ timeout: 45_000 });
    await row.locator('a[href^="/dashboard/providers/"]').first().click();
    await expect(admin.getByTestId('provider-details-page')).toBeVisible({ timeout: 45_000 });
    await expect(admin.getByTestId('provider-details-info-phone')).toContainText(i.phone.slice(-6));
    await expect(admin.getByTestId('provider-details-subscription-plan')).toContainText(/Free|مجان/i);
    await admin.context().close();
  });

  // صفحة المتجر في الأدمن: عدد الفروع = 1 (الأونبوردنج بيعمل فرع واحد) ونفس مقدم الخدمة
  test('the store details in admin show 1 branch and the right provider', async ({ browser }) => {
    const i = info();
    const admin = await openAdminPage(browser);
    await admin.goto(`/dashboard/stores/${i.storeId}`);
    await expect(admin.getByTestId('store-details-page')).toBeVisible({ timeout: 45_000 });
    await expect(admin.getByTestId('store-details-title')).toContainText(i.storeName);
    await expect(admin.getByTestId('store-details-info-branches')).toContainText(/\b1\b/);
    await expect(admin.getByTestId('store-details-info-phone')).toContainText(i.phone.slice(-6));
    await admin.context().close();
  });
});
