// تستات الأدمن – الفروع، الخدمات، المنتجات، المعدات، الدول.
// الربط مع البروفايدر (فرع/خدمات/منتجات/عمال حساب الأونبوردنج بيظهروا في الأدمن) في tests/integration/03-provider-data-in-admin.
// مفيش حذف ولا إيقاف هنا (الفروع والدول بتأثر على حسابات وتطبيقات حقيقية على staging).
import { test, expect } from '../../src/admin/fixtures';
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
import { waitForTable, query } from '../../src/admin/TableTools';

test.describe('Branches', () => {
  test('All equals Active + Inactive', async ({ list }) => {
    const l = list('branches');
    await l.goto();
    await expectAllEqualsSum(l, ['active', 'inactive']);
  });

  // منيو الفرع: التفاصيل / تعديل الفرع / حذف الفرع (العناصر مالهاش testid – بنمسكها باللينك والنص)
  test('row menu offers view details, edit and delete', async ({ list, page }) => {
    const l = list('branches');
    await l.goto();
    await expect(l.rows.first()).toBeVisible({ timeout: 45_000 });
    const id = await rowIdOf(l.rows.first());
    await l.rowMenu(l.rows.first()).click();
    const menu = openMenu(page);
    await expect(menu.locator(`a[href="/dashboard/branches/${id}"]`)).toBeVisible();
    await expect(menu.locator(`a[href="/dashboard/branches/${id}/edit"]`)).toBeVisible();
    await expect(menu.getByText(/delete|حذف/i).first()).toBeVisible();
    await closeMenu(page);
  });

  // صفحة الفرع: الاسم والتليفون والحالة واللينكات السريعة (خدمات / منتجات / معدات / عمال) فيها filter[branch_id]
  test('branch details shows info and quick links filtered by the branch', async ({ list, page, health }) => {
    const l = list('branches');
    await l.goto();
    await expect(l.rows.first()).toBeVisible({ timeout: 45_000 });
    const row = l.rows.first();
    const id = await rowIdOf(row);
    const name = (await row.locator(`a[href="/dashboard/branches/${id}"]`).first().innerText()).trim();
    await page.goto(`/dashboard/branches/${id}`);
    await expect(page.getByTestId('dashboard-header-title')).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('body')).toContainText(name);
    await expect(page.getByTestId(`status-toggle-switch-${id}`)).toBeVisible();
    for (const q of ['services', 'products', 'equipment', 'workers']) {
      const link = page.getByTestId(`quick-navigation-${q}`);
      await expect(link, q).toBeVisible();
      const href = decodeURIComponent(
        (await link.getAttribute('href')) ?? (await link.locator('a').first().getAttribute('href')) ?? '',
      );
      expect(href, `${q} link is filtered by this branch`).toContain(`filter[branch_id]=${id}`);
    }
    await health.expectHealthy();
  });

  // "الخدمات" من صفحة الفرع بتفتح شاشة الخدمات مفلترة بالفرع ده
  test('quick link "Services" opens the services list filtered by the branch', async ({ list, page }) => {
    const l = list('branches');
    await l.goto();
    await expect(l.rows.first()).toBeVisible({ timeout: 45_000 });
    const id = await rowIdOf(l.rows.first());
    await page.goto(`/dashboard/branches/${id}`);
    await page.getByTestId('quick-navigation-services').click();
    await expect(page).toHaveURL(/\/dashboard\/services/);
    await expect(page.getByTestId('services-page')).toBeVisible({ timeout: 45_000 });
    await waitForTable(page);
    expect(query(page)).toContain(`filter[branch_id]=${id}`);
    for (const t of await page.locator('tbody tr[data-testid]').allInnerTexts()) {
      expect(t.length).toBeGreaterThan(0);
    }
  });

  // صفحة تعديل الفرع بتفتح بالاسم الحالي وزرار الحفظ (من غير ما نحفظ)
  test('edit branch page is prefilled with the branch name', async ({ list, page }) => {
    const l = list('branches');
    await l.goto();
    await expect(l.rows.first()).toBeVisible({ timeout: 45_000 });
    const row = l.rows.first();
    const id = await rowIdOf(row);
    const name = (await row.locator(`a[href="/dashboard/branches/${id}"]`).first().innerText()).trim();
    await page.goto(`/dashboard/branches/${id}/edit`);
    const field = page
      .getByTestId('branch-edit-field-name')
      .locator('input')
      .or(page.locator('input[name="name"]'))
      .first();
    await expect(field).toHaveValue(name, { timeout: 45_000 });
    await expect(page.locator('input[name="phone"]')).not.toHaveValue('');
    await expect(page.getByTestId('branch-edit-save-submit')).toBeEnabled();
  });

  // صف الفرع فيه لينك للمتجر بتاعه
  test('branch row links to its store', async ({ list, page }) => {
    const l = list('branches');
    await l.goto();
    await expect(l.rows.first()).toBeVisible({ timeout: 45_000 });
    const link = l.rows.first().locator('a[href^="/dashboard/stores/"]').first();
    await link.click();
    await expect(page.getByTestId('store-details-page')).toBeVisible({ timeout: 45_000 });
  });
});

test.describe('Services', () => {
  test('All equals Active + Inactive', async ({ list }) => {
    const l = list('services');
    await l.goto();
    await expectAllEqualsSum(l, ['active', 'inactive']);
  });

  // صف الخدمة فيه لينك للمتجر ولمقدم الخدمة وللفرع
  test('service rows link to store, provider and branch', async ({ list }) => {
    const l = list('services');
    await l.goto();
    await expect(l.rows.first()).toBeVisible({ timeout: 45_000 });
    const row = l.rows.first();
    await expect(row.locator('a[href^="/dashboard/stores/"]')).toHaveCount(1);
    await expect(row.locator('a[href^="/dashboard/providers/"]')).toHaveCount(1);
    await expect(row.locator('a[href^="/dashboard/branches/"]')).toHaveCount(1);
  });

  // التبديل بين "خدمات مقدمي الخدمة" و"الخدمات الافتراضية"
  test('view toggle switches between provider services and default services', async ({ page, health }) => {
    await page.goto('/dashboard/services');
    await expect(page.getByTestId('services-page')).toBeVisible({ timeout: 45_000 });
    const provider = page.getByTestId('services-view-toggle-service-provider');
    const defaults = page.getByTestId('services-view-toggle-default-services');
    await expect(provider).toHaveAttribute('aria-pressed', 'true');
    await defaults.click();
    await expect(defaults).toHaveAttribute('aria-pressed', 'true');
    await expect(provider).toHaveAttribute('aria-pressed', 'false');
    await waitForTable(page);
    await expect(page.getByText(/Application error|Something went wrong/i)).toHaveCount(0);
    await provider.click();
    await expect(provider).toHaveAttribute('aria-pressed', 'true');
    await health.expectHealthy();
  });
});

test.describe('Products', () => {
  test('All equals Active + Inactive', async ({ list }) => {
    const l = list('products');
    await l.goto();
    await expectAllEqualsSum(l, ['active', 'inactive']);
  });

  // البحث باسم أول منتج بيلاقيه
  test('search by product name finds it', async ({ list }) => {
    const l = list('products');
    await l.goto();
    await expect(l.rows.first()).toBeVisible({ timeout: 45_000 });
    const cell = l.rows.first().locator('td').nth(1);
    const name = (await cell.innerText()).split('\n')[0].trim();
    test.skip(!name, 'could not read the product name');
    await l.searchFor(name);
    await expect(l.row(name).first()).toBeVisible({ timeout: 30_000 });
  });
});

test.describe('Equipment items', () => {
  test('All equals Active + Inactive', async ({ list }) => {
    const l = list('equipmentItems');
    await l.goto();
    await expectAllEqualsSum(l, ['active', 'inactive']);
  });

  // "عرض التفاصيل" من منيو الصف بيفتح نافذة تفاصيل المعدة (الاسم، الحالة، القسم، المتجر، الفروع)
  test('view details opens the equipment page', async ({ list, page, health }) => {
    const l = list('equipmentItems');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No equipment on staging');
    const id = await rowIdOf(l.rows.first());
    const name = await rowName(l.rows.first());
    const ids = await rowMenuActions(page, l, l.rows.first());
    expect(
      ids.some((x) => x.endsWith('-view-details')),
      ids.join(', '),
    ).toBe(true);
    // المنيو لسه مفتوحة ← بندوس "عرض التفاصيل" منها على طول
    await openRowDetails(page, l, l.rows.first());
    // التفاصيل بتفتح في نافذة فوق الجدول (?detailsId=7) – مش صفحة لوحدها
    await expect(page).toHaveURL(new RegExp(`/dashboard/equipment-items\\?.*detailsId=${id}`));
    await expect(page.getByRole('dialog').getByRole('link').first()).toHaveAttribute(
      'href',
      /\/dashboard\/stores\/\d+/,
    );
    await expectDetailsDialog(page, name);
    await health.expectHealthy();
  });
});

test.describe('Countries', () => {
  test('All equals Active + Inactive', async ({ list }) => {
    const l = list('countries');
    await l.goto();
    await expectAllEqualsSum(l, ['active', 'inactive']);
  });

  // الدول المفعّلة فيها مصر والسعودية (الدول اللي كيوي شغال فيها) – مش بنغيّر حالة أي دولة
  test('the Active tab includes Egypt and Saudi Arabia', async ({ list, page }) => {
    const l = list('countries');
    await l.goto();
    await l.tab('active').click();
    await waitForTable(page);
    const text = (await l.rows.allInnerTexts()).join('\n');
    expect(text).toMatch(/Egypt|مصر/);
    expect(text).toMatch(/Saudi Arabia|السعودية/);
    await expect(l.statusSwitch(l.rows.first())).toBeVisible();
  });
});
