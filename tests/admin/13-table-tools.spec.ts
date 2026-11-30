// تستات الأدمن – أدوات الجدول في كل شاشة: الترتيب، الصفحات، عدد الصفوف، تصدير CSV، والفلاتر.
// كل شاشة بتكتشف لوحدها الأعمدة اللي بتترتب والفلاتر اللي فيها (من الـ testids)، فلو اتضاف عمود أو فلتر جديد بيتست لوحده.
// قراءة بس – مفيش داتا بتتغيّر.
import * as fs from 'fs';
import { test, expect } from '../../src/admin/fixtures';
import { AdminList, ADMIN_LISTS } from '../../src/admin/AdminPages';
import {
  tableRows,
  waitForTable,
  query,
  sortableColumns,
  sortBy,
  sortParam,
  numericColumn,
  firstRowId,
  setPerPage,
  openFilters,
  filterControls,
  pickFilterValue,
  saveFilters,
  resetFilters,
} from '../../src/admin/TableTools';

type Screen = { title: string; key: string; path: string };

/** كل شاشات الجداول (ADMIN_LISTS) + رسائل التواصل + اشتراكات الخطط */
const SCREENS: Screen[] = [
  ...Object.entries(ADMIN_LISTS)
    .filter(([name]) => name !== 'activityLog')
    .map(([name, v]) => ({ title: name, key: v.key, path: v.path })),
  { title: 'contactMessages', key: 'contact-messages', path: '/dashboard/landing-page/contact-messages' },
];

/** فلاتر لما نختار قيمة فيها، كل الصفوف لازم يبان فيها اسم القيمة (label) */
/** أعمدة أرقام صحيحة (عدد / تقييم) – بس دي اللي بنتأكد إن ترتيبها بالأرقام صح.
 *  المبالغ مش داخلة: الشاشة فيها عملات مختلفة (EGP / SAR) والترتيب بيبقى على القيمة الخام. */
const NUMERIC_COLUMN = /count|rating|total_stores|total_users/;

const LABEL_SHOWN_IN_ROWS: Record<string, string[]> = {
  stores: ['business_category_id'],
  branches: ['store_id'],
  workers: ['store_id'],
};

for (const s of SCREENS) {
  test.describe(`Table tools – ${s.title}`, () => {
    // الترتيب: كل عمود تصاعدي وتنازلي ← sort=col / sort=-col في الـ URL، الجدول بيحمّل،
    // ولو العمود أرقام (عدد / مبلغ / تقييم) القيم مترتبة فعلاً
    test('every sortable column sorts ascending and descending', async ({ page, health }) => {
      const l = new AdminList(page, s.key, s.path);
      await l.goto();
      await waitForTable(page);
      const cols = await sortableColumns(page);
      test.skip(cols.length === 0, 'this screen has no sortable columns');
      for (const col of cols) {
        await test.step(`sort by ${col}`, async () => {
          // اسم العمود في الـ URL ممكن يختلف عن الـ testid (مثلاً display_id ← sort=id)، فبنقارن التصاعدي بالتنازلي
          await sortBy(page, col, 'asc');
          // اسم العمود في الـ URL ممكن يختلف عن الـ testid، وبعض الأعمدة معكوسة
          // (مثلاً "عمر الطلب" تصاعدي = sort=-created_at)، فبنتأكد إن التنازلي عكس التصاعدي بالظبط
          const ascParam = sortParam(page);
          expect(ascParam, `asc sort param for ${col}`).toMatch(/^-?[a-z_.]+$/i);
          const asc = NUMERIC_COLUMN.test(col) ? await numericColumn(page, col) : null;
          if (asc && asc.length > 1) {
            expect(asc, `${col} ascending`).toEqual([...asc].sort((a, b) => a - b));
          }
          await sortBy(page, col, 'desc');
          const flipped = ascParam.startsWith('-') ? ascParam.slice(1) : `-${ascParam}`;
          expect(sortParam(page), `desc sort param for ${col}`).toBe(flipped);
          const desc = NUMERIC_COLUMN.test(col) ? await numericColumn(page, col) : null;
          if (desc && desc.length > 1) {
            expect(desc, `${col} descending`).toEqual([...desc].sort((a, b) => b - a));
          }
        });
      }
      await health.expectHealthy();
    });

    // الصفحات: الصفحة 2 بتعرض صفوف تانية، "السابق" بيرجّع للأولى، "التالي" بيروح للتانية
    test('pagination moves between pages', async ({ page, health }) => {
      const l = new AdminList(page, s.key, s.path);
      await l.goto();
      await waitForTable(page);
      test.skip(
        !(await page
          .getByTestId('pagination-page-2')
          .isVisible()
          .catch(() => false)),
        'only one page of data',
      );
      const p1 = await firstRowId(page);
      await page.getByTestId('pagination-page-2').click();
      await waitForTable(page);
      const p2 = await firstRowId(page);
      expect(p2, 'page 2 shows different rows').not.toBe(p1);
      await page.getByTestId('pagination-previous').click();
      await waitForTable(page);
      expect(await firstRowId(page), '"previous" goes back to page 1').toBe(p1);
      await page.getByTestId('pagination-next').click();
      await waitForTable(page);
      expect(await firstRowId(page), '"next" goes to page 2').toBe(p2);
      await health.expectHealthy();
    });

    // عدد الصفوف في الصفحة: 6 ← 6 صفوف بالكتير، 24 ← أكتر من 12 لو الداتا أكتر من 12
    test('rows per page changes the number of rows', async ({ page }) => {
      const l = new AdminList(page, s.key, s.path);
      await l.goto();
      await waitForTable(page);
      test.skip(
        !(await page
          .getByTestId('pagination-per-page-trigger')
          .isVisible()
          .catch(() => false)),
        'no rows-per-page control',
      );
      const before = await tableRows(page).count();
      // لازم نعرف فيه صفحة تانية ولا لأ قبل ما نغيّر لـ 6 (بعد 6 هيبقى فيه صفحة تانية دايمًا)
      const morePages = await page
        .getByTestId('pagination-page-2')
        .isVisible()
        .catch(() => false);
      await setPerPage(page, 6);
      await expect
        .poll(() => tableRows(page).count(), { message: '6 per page', timeout: 30_000 })
        .toBeLessThanOrEqual(6);
      if (before >= 12 && morePages) {
        await setPerPage(page, 24);
        await expect
          .poll(() => tableRows(page).count(), { message: '24 per page shows more than 12', timeout: 30_000 })
          .toBeGreaterThan(12);
      }
    });

    // تصدير CSV: بينزّل ملف .csv فيه سطر عناوين + صفوف
    test('export CSV downloads a CSV file with a header row', async ({ page }) => {
      const l = new AdminList(page, s.key, s.path);
      await l.goto();
      await waitForTable(page);
      test.skip(!(await l.exportCsv.isVisible().catch(() => false)), 'no CSV export on this screen');
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 60_000 }),
        l.exportCsv.click(),
      ]);
      expect(download.suggestedFilename(), 'file name').toMatch(/\.csv$/i);
      const file = await download.path();
      const text = fs.readFileSync(file, 'utf8').replace(/^﻿/, '');
      const lines = text.split(/\r?\n/).filter((x) => x.trim());
      expect(lines.length, 'CSV has a header row').toBeGreaterThanOrEqual(1);
      expect(lines[0], 'header row has several columns').toMatch(/,|;/);
      const rowsOnScreen = await tableRows(page).count();
      if (rowsOnScreen > 0) {
        expect(lines.length - 1, 'CSV has data rows when the table has rows').toBeGreaterThan(0);
      }
    });

    // الفلاتر: كل فلتر لوحده ← نختار قيمة ← حفظ ← filter[key] في الـ URL والجدول بيحمّل من غير 5xx
    // ← (في بعض الفلاتر) كل الصفوف فيها القيمة المختارة ← إعادة تعيين بيشيل الفلتر
    test('every filter applies, filters the table and resets', async ({ page, health }) => {
      // شاشات زي المواعيد فيها 7 فلاتر – كل فلتر = فتح + اختيار + حفظ + إعادة تعيين
      test.setTimeout(600_000);
      const l = new AdminList(page, s.key, s.path);
      await l.goto();
      await waitForTable(page);
      test.skip(!(await l.filters.isVisible().catch(() => false)), 'no filters on this screen');
      // فلاتر متحطوطة من الأول في الـ URL (زي الكوبونات: owner_type و currency) مابنلمسهاش
      const baseline = query(page);
      const d = await openFilters(page);
      const controls = (await filterControls(d)).filter((f) => !baseline.includes(`filter[${f.key}]`));
      await page.keyboard.press('Escape');
      test.skip(controls.length === 0, 'no select / list filters (only dates or numbers)');
      for (const f of controls) {
        await test.step(`filter ${f.key}`, async () => {
          const dialog = await openFilters(page);
          const picked = await pickFilterValue(page, dialog, f);
          if (!picked) {
            await page.keyboard.press('Escape');
            test.info().annotations.push({ type: 'note', description: `filter ${f.key} has no options` });
            return;
          }
          await saveFilters(page, dialog);
          expect(query(page), `URL has filter[${f.key}]`).toContain(`filter[${f.key}]=${picked.value}`);
          await expect(page.getByText(/Application error|Something went wrong/i)).toHaveCount(0);
          if (LABEL_SHOWN_IN_ROWS[s.title]?.includes(f.key)) {
            for (const t of await tableRows(page).allInnerTexts()) {
              expect(t, `row matches ${f.key} = ${picked.label}`).toContain(picked.label);
            }
          }
          await resetFilters(page);
          expect(query(page), 'reset removes the filter').not.toContain(`filter[${f.key}]=${picked.value}`);
        });
      }
      await health.expectHealthy();
    });
  });
}
