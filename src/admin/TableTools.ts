/**
 * أدوات الجدول المشتركة في كل شاشات الأدمن: الترتيب، الصفحات، عدد الصفوف في الصفحة، تصدير CSV، والفلاتر.
 * كلها على نفس الـ testids في كل الشاشات:
 *   الترتيب      data-table-sort-<col>  (زرار في الهيدر) ← منيو فيها data-table-sort-<col>-asc / -desc ← ?sort=col / ?sort=-col
 *   الصفحات      pagination-page-<n> / pagination-next / pagination-previous (الصفحة مش بتتكتب في الـ URL)
 *   عدد الصفوف   pagination-per-page-trigger ← pagination-per-page-<6|12|24|36|48|64>
 *   CSV          data-table-export-csv
 *   الفلاتر      data-table-filters-trigger ← نافذة فيها:
 *                 data-table-filter-<key>-select  (اختيار واحد)  ← data-table-filter-<key>-option-<value>
 *                 data-table-filter-<key>-command (بحث + اختيار) ← data-table-filter-<key>-command-option-<id>
 *                 data-table-filters-save / data-table-filters-reset
 *                 ← ?filter[key]=value&filterLabel[key]=label
 */
import { Page, Locator, expect } from '@playwright/test';

/** الصفوف (من غير الهيدر وصف "مفيش نتايج") */
export function tableRows(page: Page): Locator {
  return page.locator('tbody tr[data-testid]');
}

/** بيستنى الجدول يحمّل بعد أي تغيير (ترتيب / صفحة / فلتر) */
export async function waitForTable(page: Page): Promise<void> {
  // من غير networkidle: الأدمن فيه polling فـ networkidle ساعات مابيحصلش وبياكل 15 ثانية في كل خطوة.
  // بنستنى الـ skeleton يختفي ويبقى فيه صفوف أو صف "مفيش نتايج".
  await page.waitForTimeout(800);
  await expect(async () => {
    const loading = await page.locator('[data-testid$="-skeleton"], tbody [class*="skeleton"]').count();
    const rows = await page.locator('tbody tr[data-testid]').count();
    const empty = await page.locator('tbody tr:not([data-testid])').filter({ hasText: /\S/ }).count();
    expect(loading === 0 && (rows > 0 || empty > 0), 'table finished loading').toBe(true);
  })
    .toPass({ timeout: 30_000 })
    .catch(() => undefined);
}

/** قيمة sort في الـ URL (مثلاً "name" أو "-created_at") */
export function sortParam(page: Page): string {
  return new URL(page.url()).searchParams.get('sort') ?? '';
}

/** الـ query string متفكّك (عشان نقرا filter[...] و sort) */
export function query(page: Page): string {
  return decodeURIComponent(new URL(page.url()).search);
}

// ===================== الترتيب =====================

/** أسامي الأعمدة اللي ليها ترتيب في الشاشة */
export async function sortableColumns(page: Page): Promise<string[]> {
  const ids = await page
    .locator('[data-testid^="data-table-sort-"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid') ?? ''));
  return ids.filter((id) => !/-(asc|desc)$/.test(id)).map((id) => id.replace('data-table-sort-', ''));
}

/** بيرتّب بعمود (تصاعدي / تنازلي) من منيو الهيدر */
export async function sortBy(page: Page, col: string, dir: 'asc' | 'desc'): Promise<void> {
  await page.getByTestId(`data-table-sort-${col}`).click();
  await page.getByTestId(`data-table-sort-${col}-${dir}`).click();
  await waitForTable(page);
}

/** رقم العمود (index) اللي فيه زرار الترتيب – عشان نقرا خانات العمود ده في الصفوف */
export async function columnIndex(page: Page, col: string): Promise<number> {
  return page.getByTestId(`data-table-sort-${col}`).evaluate((el) => {
    // خانات الهيدر في الأدمن <td> جوه <thead> (مش <th>)
    const th = el.closest('th, td');
    return th && th.parentElement ? Array.from(th.parentElement.children).indexOf(th) : -1;
  });
}

/**
 * قيم العمود كأرقام لو كل الخانات فيها رقم واحد بس (عدد، مبلغ، تقييم).
 * لو أي خانة مش رقم واضح (تاريخ، اسم، "0 - 0") بيرجّع null – ساعتها مابنقارنش الترتيب بالأرقام.
 */
export async function numericColumn(page: Page, col: string): Promise<number[] | null> {
  const idx = await columnIndex(page, col);
  if (idx < 0) {
    return null;
  }
  const texts = await tableRows(page).evaluateAll(
    (rows, i) => rows.map((r) => (r.children[i] as HTMLElement | undefined)?.innerText.trim() ?? ''),
    idx,
  );
  const nums: number[] = [];
  for (const raw of texts) {
    const t = raw.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/,/g, '');
    const all = t.match(/\d+(\.\d+)?/g) ?? [];
    if (all.length !== 1 || /[/:]/.test(t)) {
      return null;
    }
    nums.push(Number(all[0]));
  }
  return nums;
}

// ===================== الصفحات =====================

/** testid أول صف (بيتغيّر لما الصفحة تتغيّر) */
export async function firstRowId(page: Page): Promise<string> {
  await expect(tableRows(page).first()).toBeVisible({ timeout: 30_000 });
  return (await tableRows(page).first().getAttribute('data-testid')) ?? '';
}

/** بيغيّر عدد الصفوف في الصفحة */
export async function setPerPage(page: Page, n: 6 | 12 | 24 | 36 | 48 | 64): Promise<void> {
  await page.getByTestId('pagination-per-page-trigger').click();
  await page.getByTestId(`pagination-per-page-${n}`).click();
  await waitForTable(page);
}

// ===================== الفلاتر =====================

export type FilterControl = { key: string; kind: 'select' | 'command' };

/** نافذة الفلاتر المفتوحة */
export function filtersDialog(page: Page): Locator {
  return page.getByRole('dialog').filter({ has: page.getByTestId('data-table-filters-save') });
}

export async function openFilters(page: Page): Promise<Locator> {
  await page.getByTestId('data-table-filters-trigger').click();
  const d = filtersDialog(page);
  await expect(d).toBeVisible();
  return d;
}

/** الفلاتر اللي بتتختار من لستة (select / command) في نافذة الفلاتر المفتوحة */
export async function filterControls(dialog: Locator): Promise<FilterControl[]> {
  const ids = await dialog
    .locator('[data-testid$="-select"], [data-testid$="-command"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid') ?? ''));
  return ids
    .filter((id) => id.startsWith('data-table-filter-'))
    .map((id) => {
      const kind = id.endsWith('-select') ? 'select' : 'command';
      return {
        key: id.replace('data-table-filter-', '').replace(/-(select|command)$/, ''),
        kind,
      } as FilterControl;
    });
}

/**
 * بيختار قيمة في فلتر (أول قيمة غير "الكل") ويرجّع الـ value والـ label.
 * لو الفلتر مالوش اختيارات بيرجّع null.
 */
export async function pickFilterValue(
  page: Page,
  dialog: Locator,
  f: FilterControl,
): Promise<{ value: string; label: string } | null> {
  const trigger = dialog.getByTestId(`data-table-filter-${f.key}-${f.kind}`);
  await trigger.click();
  const prefix =
    f.kind === 'select' ? `data-table-filter-${f.key}-option-` : `data-table-filter-${f.key}-command-option-`;
  const options = page.locator(`[data-testid^="${prefix}"]`);
  await expect(options.first())
    .toBeVisible({ timeout: 15_000 })
    .catch(() => undefined);
  const ids = await options.evaluateAll((els) => els.map((e) => e.getAttribute('data-testid') ?? ''));
  const pick = ids.find((id) => !/-option-all$/.test(id));
  if (!pick) {
    await page.keyboard.press('Escape');
    return null;
  }
  const opt = page.getByTestId(pick);
  const label = (await opt.innerText()).trim();
  await opt.click();
  // الـ command بيقفل لوحده بعد الاختيار، والـ select كمان – نتأكد إن النافذة لسه مفتوحة
  await expect(dialog).toBeVisible();
  return { value: pick.replace(prefix, ''), label };
}

/** حفظ الفلاتر */
export async function saveFilters(page: Page, dialog: Locator): Promise<void> {
  await dialog.getByTestId('data-table-filters-save').click();
  await expect(dialog).toBeHidden();
  await waitForTable(page);
}

/** "إعادة تعيين الكل" + حفظ ← الـ URL مفيهوش filter[ */
export async function resetFilters(page: Page): Promise<void> {
  const d = await openFilters(page);
  await d.getByTestId('data-table-filters-reset').click();
  if (await d.isVisible()) {
    await d.getByTestId('data-table-filters-save').click();
  }
  await expect(d).toBeHidden();
  await waitForTable(page);
}
