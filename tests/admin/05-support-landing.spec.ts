// تستات الشكاوى والدعم وصفحة اللاندنج (بيانات التواصل والرسايل) في الأدمن.
// كلها قراءة بس – مفيش ردود ولا ملاحظات بتتبعت على تذاكر حقيقية.
import { test, expect } from '../../src/admin/fixtures';

// الشكاوى: All = مجموع الحالات، وفتح أول شكوى بيودّي لصفحة التفاصيل وفيها قسم الملاحظات الداخلية
test.describe('Complaints', () => {
  test('All equals the sum of the status tabs', async ({ list }) => {
    const l = list('complaints');
    await l.goto();
    let sum = 0;
    for (const s of ['open', 'in_progress', 'resolved', 'closed', 'rejected']) {
      sum += await l.tabCount(s);
    }
    expect(await l.tabCount('all')).toBe(sum);
  });

  test('view details opens the complaint page with internal notes', async ({ list, page }) => {
    const l = list('complaints');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No complaints on staging');
    const row = l.rows.first();
    await l.rowMenu(row).click();
    await page.locator('[data-testid$="-view-details"]').first().click();
    await expect(page).toHaveURL(/\/dashboard\/complaints\/\d+/);
    await expect(page.getByTestId('complaint-details-page')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId('complaint-details-internal-note-input')).toBeVisible();
    await expect(page.getByTestId('complaint-details-internal-note-save')).toBeVisible();
  });
});

// الدعم: All = مجموع الحالات، وصفحة التذكرة فيها الرد والمرفق والملاحظات الداخلية
test.describe('Help & support', () => {
  test('All equals the sum of the status tabs', async ({ list }) => {
    const l = list('helpSupport');
    await l.goto();
    let sum = 0;
    for (const s of ['open', 'waiting', 'in_progress', 'resolved', 'closed']) {
      sum += await l.tabCount(s);
    }
    expect(await l.tabCount('all')).toBe(sum);
  });

  test('view details opens the ticket with reply, attachment and internal notes', async ({ list, page }) => {
    const l = list('helpSupport');
    await l.goto();
    test.skip((await l.rows.count()) === 0, 'No support tickets on staging');
    const row = l.rows.first();
    await l.rowMenu(row).click();
    await page.locator('[data-testid$="-view-details"]').first().click();
    await expect(page).toHaveURL(/\/dashboard\/help-support\/\d+/);
    await expect(page.getByTestId('help-support-details-page')).toBeVisible({ timeout: 45_000 });
    for (const id of [
      'help-support-send-reply',
      'help-support-attach-file',
      'help-support-details-internal-note-input',
    ]) {
      await expect(page.getByTestId(id)).toBeVisible();
    }
  });
});

// صفحة اللاندنج – بيانات التواصل
test.describe('Landing page – contact information', () => {
  // الكروت فيها تليفون وإيميل صحيح وواتساب، ولينك "View Landing Page"، وآخر تحديث (التاريخ ومين)
  test('shows phone, email, WhatsApp, landing link and last update', async ({ page }) => {
    await page.goto('/dashboard/landing-page/contact-information');
    await expect(page.getByTestId('contact-information-page')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByTestId('contact-phone')).toContainText(/\d{6,}|\d+ \d+/);
    await expect(page.getByTestId('contact-email')).toContainText(/[^@\s]+@[^@\s]+\.[^@\s]+/);
    await expect(page.getByTestId('contact-whatsapp')).toContainText(/\d/);
    await expect(page.getByTestId('view-landing-page-link')).toHaveAttribute('href', /http/);
    await expect(page.getByTestId('last-update-at')).toContainText(/\d{4}/);
    await expect(page.getByTestId('last-update-by')).not.toBeEmpty();
  });

  // "تعديل": الفورم بيفتح بنفس القيم الحالية، و"إلغاء" بيرجّع من غير ما يغيّر حاجة
  test('edit form is prefilled and cancel changes nothing', async ({ page }) => {
    await page.goto('/dashboard/landing-page/contact-information');
    // الكارت بيتملي بعد ما الداتا توصل – نستنى الإيميل يظهر الأول
    await expect(page.getByTestId('contact-email')).toContainText('@', { timeout: 45_000 });
    const emailCard =
      (await page.getByTestId('contact-email').innerText()).match(/[^@\s]+@[^@\s]+\.[^@\s]+/)?.[0] ?? '';
    await page.getByTestId('contact-information-edit-button').click();
    await expect(
      page
        .getByTestId('contact-information-field-email')
        .locator('input')
        .or(page.locator('input[name="email"]'))
        .first(),
    ).toHaveValue(emailCard);
    await page.getByTestId('contact-information-cancel-button').click();
    await expect(page.getByTestId('contact-email')).toContainText(emailCard);
  });

  // رسايل التواصل: الصفحة بتفتح
  test('contact messages page opens', async ({ page, health }) => {
    await page.goto('/dashboard/landing-page/contact-messages');
    await expect(page.getByTestId('contact-messages-page')).toBeVisible({ timeout: 45_000 });
    await health.expectHealthy();
  });
});
