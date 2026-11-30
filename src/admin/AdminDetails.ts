/**
 * Helpers لشاشات الأدمن اللي فيها منيو صف + صفحة تفاصيل:
 * المتاجر، مقدمي الخدمة، العمال، العملاء، الطلبات، المواعيد، التقييمات، السحب، الكوبونات، اللافتات.
 *
 * منيو الصف في الأدمن (Radix) عناصره <a>/<button> بـ data-testid ومن غير role="menuitem"،
 * فبنمسكها بالـ testid مش بالـ role. أمثلة:
 *   store-actions-trigger-53     ← store-action-view-53 / -edit- / -reject- / -delete-
 *   provider-actions-trigger-122 ← provider-action-view-122 / provider-action-delete-122
 *   order-row-23-menu            ← order-row-23-view-details / -change-status / -start-refund / -cancel
 *   withdrawal-row-8-menu        ← withdrawal-row-8-approve / -reject / -view-details
 */
import { Page, Locator, expect } from '@playwright/test';
import { AdminList } from './AdminPages';

/** الـ id من testid الصف: "store-row-53" ← 53 */
export async function rowIdOf(row: Locator): Promise<number> {
  const tid = (await row.getAttribute('data-testid')) ?? '';
  return Number(tid.match(/-row-(\d+)$/)?.[1] ?? NaN);
}

/** المنيو المفتوحة دلوقتي */
export function openMenu(page: Page): Locator {
  return page.locator('[role="menu"][data-state="open"]').last();
}

/** بيفتح منيو الصف ويرجّع testids كل الاختيارات اللي فيها */
export async function rowMenuActions(page: Page, list: AdminList, row: Locator): Promise<string[]> {
  await list.rowMenu(row).click();
  const menu = openMenu(page);
  await expect(menu).toBeVisible();
  await expect(menu.locator('[data-testid]').first()).toBeVisible();
  return menu
    .locator('[data-testid]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid') ?? ''));
}

/** بيقفل المنيو من غير ما يختار حاجة */
export async function closeMenu(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await expect(page.locator('[role="menu"][data-state="open"]')).toHaveCount(0);
  // Radix بيشيل المنيو من الصفحة بعد أنيميشن القفل – لو دوسنا على الزرار قبلها الضغطة بتضيع
  await expect(page.locator('[role="menu"]'))
    .toHaveCount(0, { timeout: 5_000 })
    .catch(() => undefined);
}

/**
 * بيدوس "التفاصيل / View details" من منيو الصف.
 * لو المنيو مفتوحة أصلاً (بعد rowMenuActions) بيستخدمها على طول من غير ما يقفلها ويفتحها تاني.
 * لو مقفولة بيفتحها – ولو الضغطة ضاعت بيجرّب تاني بالكيبورد (Enter على الزرار).
 */
export async function openRowDetails(page: Page, list: AdminList, row: Locator): Promise<void> {
  const open = page.locator('[role="menu"][data-state="open"]');
  // "التفاصيل" testid فيه view (equipment-item-row-7-view-details / store-action-view-…) أو details
  const item = open.last().locator('[data-testid*="view"], [data-testid*="details"]').first();
  let attempt = 0;
  await expect(async () => {
    if (!(await item.isVisible())) {
      const trigger = list.rowMenu(row);
      if (attempt++ % 2 === 0) {
        await trigger.click();
      } else {
        await page.keyboard.press('Escape');
        await trigger.focus();
        await page.keyboard.press('Enter');
      }
    }
    await expect(item).toBeVisible({ timeout: 3_000 });
  }).toPass({ timeout: 30_000 });
  await item.click();
}

/**
 * نافذة التفاصيل اللي بتفتح فوق الجدول (?detailsId=N) – زي المعدات والجمهور:
 * النافذة ظاهرة وفيها اسم الصف، و Escape بيقفلها وبيشيل detailsId من اللينك.
 */
export async function expectDetailsDialog(page: Page, name: string): Promise<void> {
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 45_000 });
  if (name) await expect(dialog).toContainText(name);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).not.toHaveURL(/detailsId=/);
}

/** أول نص حقيقي في الصف (الاسم غالبًا) – بيعدّي الخانات الفاضية والأرقام لوحدها */
export async function rowName(row: Locator): Promise<string> {
  for (const cell of await row.locator('td').allInnerTexts()) {
    const line = (cell.split('\n').find((x) => x.trim()) ?? '').trim();
    if (line && !/^[#\d\s]+$/.test(line)) return line;
  }
  return '';
}

/**
 * يتأكد إن "All" = مجموع تابات الحالة.
 * (التراش مش داخل في All في الأدمن – بيتعدّ لوحده)
 */
export async function expectAllEqualsSum(list: AdminList, statuses: string[]): Promise<void> {
  // الأرقام اللي على التابات بتحمّل واحدة واحدة – بنعيد القراية لحد ما تثبت (أو 25 ثانية)
  let msg = '';
  await expect(async () => {
    const parts: string[] = [];
    let sum = 0;
    for (const s of statuses) {
      const n = await list.tabCount(s);
      parts.push(`${s}=${n}`);
      sum += n;
    }
    const all = await list.tabCount('all');
    msg = `All (${all}) should equal ${parts.join(' + ')} = ${sum}`;
    expect(all, msg).toBe(sum);
  }).toPass({ timeout: 25_000, intervals: [1_000, 2_000, 3_000] });
}

/** علامة البج في تقرير HTML (بتظهر تحت اسم التست، والريبورتر بيلمّها في آخر الرن) */
export function knownBug(
  testInfo: { annotations: { type: string; description?: string }[] },
  id: string,
  what: string,
) {
  testInfo.annotations.push({ type: `known bug ${id}`, description: what });
}
