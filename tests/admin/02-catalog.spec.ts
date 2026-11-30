// تستات الكتالوج في الأدمن: Business / Service / Product / Equipment categories و Experience levels.
// لكل شاشة: الفورم بيرفض الحفظ فاضي ← إضافة ← البحث بيلاقيها ← تعديل ← إيقاف ← حذف (Trash) ← استرجاع ← حذف تاني.
// كل الداتا اسمها بيبدأ بـ "QA Auto" وفي الآخر بتتحذف (الأدمن مفيهوش حذف نهائي – بتفضل في الـ Trash).
import { test, expect, openAdminPage } from '../../src/admin/fixtures';
import { catalog, CATALOGS, CatalogName } from '../../src/admin/AdminPages';
import { bi, L, DATA } from '../../src/admin/adminI18n';

/** رقم مميز للرن ده عشان الأسماء ماتتكررش */
const RUN = String(Date.now()).slice(-6);
/** النشاط التجاري اللي التصنيفات بتتربط بيه (نفس نوع متجر الأونبوردنج: صالون تجميل) */
const BUSINESS = L(DATA.beautySalon.en, DATA.beautySalon.ar);

for (const name of Object.keys(CATALOGS) as CatalogName[]) {
  test.describe(`Catalog – ${name}`, () => {
    test.describe.configure({ mode: 'serial' });
    const en = `QA Auto ${name} ${RUN}`;
    const ar = `تصنيف تجريبي ${RUN}`;
    /** الاسم اللي بيظهر في الجدول (بلغة الواجهة) */
    const shown = L(en, ar);
    const edited = L(`${en} Edited`, `${ar} معدل`);
    let id = 0;

    // تنضيف لو تست وقع في النص
    test.afterAll(async ({ browser }) => {
      const page = await openAdminPage(browser);
      await catalog(page, name)
        .cleanupQa()
        .catch(() => undefined);
      await page.context().close();
    });

    // الحفظ والخانات فاضية: المتوقع "Arabic title is required" و "English title is required" والنافذة تفضل مفتوحة
    test('empty form shows required errors', async ({ page }) => {
      const c = catalog(page, name);
      await c.goto();
      await c.openCreate();
      await c.dialog.getByRole('button', { name: bi('Save') }).click();
      await expect(c.dialog.getByText(bi('Arabic title is required'))).toBeVisible();
      await expect(c.dialog.getByText(bi('English title is required'))).toBeVisible();
      await c.dialog.getByRole('button', { name: bi('Cancel') }).click();
      await expect(c.dialog).toBeHidden();
    });

    // إضافة: بيظهر في الجدول "Active" وتاب "All" بيزيد 1، والبحث بالاسم بيلاقيه
    test('create a category → it is listed as Active', async ({ page }) => {
      const c = catalog(page, name);
      await c.goto();
      const before = await c.tabCount('all');
      id = await c.create({
        en,
        ar,
        businessCategories: CATALOGS[name].needsBusiness ? [BUSINESS] : undefined,
      });
      expect(id, 'new id').toBeGreaterThan(0);
      expect(await c.statusOf(id)).toBe('Active');
      await c.goto();
      await expect.poll(() => c.tabCount('all'), { timeout: 30_000 }).toBe(before + 1);
    });

    // تعديل الاسم الإنجليزي: النافذة بتفتح بالقيم القديمة، وبعد "Update" الاسم الجديد بيظهر
    test('edit the category name', async ({ page }) => {
      const c = catalog(page, name);
      await c.goto();
      await c.searchFor(shown);
      await c.menu(id, 'edit');
      await expect(c.dialog.locator('input[name="title_en"]')).toHaveValue(en);
      await expect(c.dialog.locator('input[name="title_ar"]')).toHaveValue(ar);
      await c.fillAndSave({ en: `${en} Edited`, ar: `${ar} معدل` });
      await c.searchFor(edited);
      await expect(c.rowById(id)).toContainText(edited);
    });

    // إيقاف من السويتش (تأكيد ← نجاح): الحالة "Inactive" وتاب Inactive بيزيد
    test('deactivate → status Inactive', async ({ page }) => {
      const c = catalog(page, name);
      await c.goto();
      const inactiveBefore = await c.tabCount('inactive');
      await c.searchFor(shown);
      await c.toggle(id);
      await expect.poll(() => c.statusOf(id), { timeout: 30_000 }).toBe('Inactive');
      await c.goto();
      await expect.poll(() => c.tabCount('inactive'), { timeout: 30_000 }).toBe(inactiveBefore + 1);
    });

    // حذف: بيختفي من "All" ويظهر في الـ Trash بحالة "Trashed"، والاسترجاع بيرجّعه
    test('delete → goes to Trash → restore brings it back', async ({ page }) => {
      const c = catalog(page, name);
      await c.goto();
      await c.searchFor(shown);
      await c.remove(id);
      await expect(c.rowById(id)).toHaveCount(0, { timeout: 30_000 });
      await c.tab('trashed').click();
      await c.searchFor(shown);
      await expect.poll(() => c.statusOf(id), { timeout: 30_000 }).toBe('Trashed');
      await c.restore(id);
      await c.tab('all').click();
      await c.searchFor(shown);
      await expect(c.rowById(id)).toBeVisible({ timeout: 30_000 });
      // تنضيف
      await c.remove(id);
      await expect(c.rowById(id)).toHaveCount(0, { timeout: 30_000 });
    });
  });
}
