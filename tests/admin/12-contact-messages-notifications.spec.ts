// تستات الأدمن – رسايل "تواصل معنا" (اللي جاية من صفحة اللاندنج) وجرس الإشعارات.
// قراءة بس: مفيش رد بيتبعت ومفيش "تعليم الكل كمقروء".
import { test, expect } from '../../src/admin/fixtures';
import { AdminList } from '../../src/admin/AdminPages';
import { rowIdOf } from '../../src/admin/AdminDetails';

function messages(page: import('@playwright/test').Page): AdminList {
  return new AdminList(page, 'contact-messages', '/dashboard/landing-page/contact-messages');
}

test.describe('Contact messages', () => {
  // التابات: الكل = عملاء + مقدمي خدمة
  test('All equals Users + Providers', async ({ page }) => {
    const l = messages(page);
    await l.goto();
    const all = await l.tabCount('all');
    const users = await l.tabCount('user');
    const providers = await l.tabCount('provider');
    expect(all, `All (${all}) = users ${users} + providers ${providers}`).toBe(users + providers);
  });

  // كل صف فيه رقم MSG-xxxx وإيميل
  test('rows show a MSG reference and an email', async ({ page }) => {
    const l = messages(page);
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No contact messages on staging');
    const first = await l.rows.first().innerText();
    expect(first).toMatch(/MSG-\d+/);
    expect(first).toMatch(/[^@\s]+@[^@\s]+\.[^@\s]+/);
  });

  // "عرض" بيفتح صفحة الرسالة: الرد بالإيميل ونسخ الإيميل والرجوع للقايمة
  test('view opens the message details with reply and copy email', async ({ page, health }) => {
    const l = messages(page);
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No contact messages on staging');
    const row = l.rows.first();
    const id = await rowIdOf(row);
    const ref = (await row.innerText()).match(/MSG-\d+/)?.[0] ?? '';
    await page.getByTestId(`contact-message-row-${id}-view`).click();
    await expect(page).toHaveURL(new RegExp(`/contact-messages/${id}$`));
    const details = page.getByTestId('contact-message-details-page');
    await expect(details).toBeVisible({ timeout: 45_000 });
    await expect(details).toContainText(ref);
    await expect(page.getByTestId('contact-message-reply-button')).toBeVisible();
    await expect(page.getByTestId('contact-message-copy-email-button')).toBeVisible();
    await health.expectHealthy();
    await page.getByTestId('dashboard-header-back-link').click();
    await expect(page.getByTestId('contact-messages-page')).toBeVisible({ timeout: 30_000 });
  });

  // تاب "مقدمي الخدمة" بيفلتر الجدول
  test('the Providers tab filters the table', async ({ page }) => {
    const l = messages(page);
    await l.goto();
    const n = await l.tabCount('provider');
    await page.getByTestId('contact-messages-tab-provider').click();
    await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
    await page.waitForTimeout(1_500);
    if (n === 0) {
      await expect(l.rows).toHaveCount(0);
    } else {
      expect(await l.rows.count()).toBeGreaterThan(0);
      expect(await l.rows.count()).toBeLessThanOrEqual(n);
    }
  });
});

test.describe('Notifications bell', () => {
  // الجرس بيفتح لستة الإشعارات فيها تابين (الكل / غير المقروءة)
  test('the bell opens the notifications panel with All / Unread tabs', async ({ page, health }) => {
    await page.goto('/dashboard');
    await page.getByTestId('notification-bell').click();
    const panel = page
      .locator('[data-radix-popper-content-wrapper], [role="dialog"]')
      .filter({ has: page.getByRole('tab') })
      .last();
    await expect(panel).toBeVisible();
    await expect(panel.getByRole('tab')).toHaveCount(2);
    await panel.getByRole('tab').nth(1).click();
    await expect(panel.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Escape');
    await health.expectHealthy();
  });
});
