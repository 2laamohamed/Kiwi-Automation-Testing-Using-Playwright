// صفحة اللاندنج – سكشن "تواصل معنا" (البيانات + الفورم) والفوتر (السوشيال والشروط والأحكام).
// الرسالة الناجحة بتتبعت باسم "QA Auto Landing …" وإيميل example.com (دومين تجارب) – بتظهر في الأدمن في رسائل التواصل.
import { test, expect, knownBug } from '../../src/landing/fixtures';

const RUN = String(Date.now()).slice(-6);

test.describe('Landing – contact information', () => {
  // التليفون والإيميل والواتساب لينكات شغالة (tel: / mailto: / wa.me)
  test('phone, email and WhatsApp are valid links', async ({ landing }) => {
    await landing.open('en');
    const c = landing.contact;
    await expect(c.locator('a[href^="tel:+"]').first()).toBeAttached();
    expect(await c.locator('a[href^="mailto:"]').first().getAttribute('href')).toMatch(
      /^mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}$/i,
    );
    expect(await c.locator('a[href*="wa.me/"]').first().getAttribute('href')).toMatch(
      /^https:\/\/wa\.me\/\d{8,15}$/,
    );
  });

  // (BUG R2) بيانات التواصل والسوشيال لسه وهمية (+201000000000 / example / ex2ample)
  test('(BUG R2) contact and social links are real, not placeholders', async ({ landing, page }) => {
    test.fail(true, 'R2 – placeholder contact / social data on the landing page (Data)');
    knownBug(
      'R2',
      'Landing contact + social links are placeholders (+201000000000, wa.me/201111111111, example)',
    );
    await landing.open('en');
    const hrefs = await page
      .locator('#contact a, footer a')
      .evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    const fake = hrefs.filter((h) => /example|ex2ample|201000000000|201111111111/i.test(h));
    expect(fake, `placeholder links:\n${fake.join('\n')}`).toEqual([]);
  });
});

test.describe('Landing – contact form', () => {
  // إرسال الفورم فاضي ← رسايل الاسم والإيميل والرسالة، ومفيش رسالة نجاح
  test('empty form shows the required-field errors', async ({ landing, page }) => {
    await landing.open('en');
    await landing.scrollTo('contact');
    await landing.contactSubmit.click();
    await expect(landing.contactErrors.first()).toBeVisible();
    await expect(landing.contact).toContainText('Name is required');
    await expect(landing.contact).toContainText(/valid email/i);
    await expect(landing.contact).toContainText('Message is required');
    await expect(page.getByText(/We received your message/i)).toHaveCount(0);
  });

  // إيميل غلط ← "Please enter a valid email address"
  test('an invalid email is rejected', async ({ landing }) => {
    await landing.open('en');
    await landing.scrollTo('contact');
    await landing.contactName.fill('QA Auto');
    await landing.contactEmail.fill('not-an-email');
    await landing.contactMessage.fill('QA Auto – invalid email check');
    await landing.contactSubmit.click();
    await expect(landing.contact).toContainText(/valid email/i);
  });

  // "أنا…": عميل مختار افتراضياً، والضغط على "صاحب نشاط" بيبدّل
  test('"I am a…" switches between Client and Business owner', async ({ landing }) => {
    await landing.open('en');
    await landing.scrollTo('contact');
    await expect(landing.contactRole('client')).toHaveAttribute('aria-checked', 'true');
    await landing.contactRole('business').click();
    await expect(landing.contactRole('business')).toHaveAttribute('aria-checked', 'true');
    await expect(landing.contactRole('client')).toHaveAttribute('aria-checked', 'false');
  });

  // "بنساعدك في إيه": 4 اختيارات
  test('the subject list has the 4 options', async ({ landing, page }) => {
    await landing.open('en');
    await landing.scrollTo('contact');
    await landing.contactSubject.click();
    const options = page.getByRole('option');
    await expect(options).toHaveCount(4);
    await expect(options).toHaveText([
      /Getting my business on Kiwi/,
      /Help with a booking/,
      /Account or app support/,
      /Something else/,
    ]);
    await page.keyboard.press('Escape');
  });

  // فورم صحيح ← "Thank you! We received your message" والفورم بيتفضّى
  test('a valid message is sent, confirmed and the form resets', async ({ landing, page, health }) => {
    await landing.open('en');
    await landing.scrollTo('contact');
    await landing.fillContact({
      name: `QA Auto Landing ${RUN}`,
      email: `qa.auto.landing.${RUN}@example.com`,
      role: 'client',
      subject: 'Something else',
      message: `QA Auto – landing contact form check ${RUN}, please ignore.`,
    });
    await landing.contactSubmit.click();
    await expect(page.getByText(/We received your message/i).first()).toBeVisible({ timeout: 30_000 });
    await expect(landing.contactName).toHaveValue('');
    await expect(landing.contactMessage).toHaveValue('');
    await health.expectHealthy();
  });

  // نفس الفورم بالعربي: إرسال فاضي بيطلع رسايل أخطاء
  test('Arabic form also validates required fields', async ({ landing }) => {
    await landing.open('ar');
    await landing.scrollTo('contact');
    await landing.contactSubmit.click();
    expect(await landing.contactErrors.count()).toBeGreaterThanOrEqual(3);
  });
});

test.describe('Landing – footer', () => {
  // السوشيال: فيسبوك ولينكدإن وX موجودين ولينكاتهم https
  test('social links (Facebook, LinkedIn, X) are present', async ({ page, landing }) => {
    await landing.open('en');
    for (const name of ['Facebook', 'LinkedIn', 'X']) {
      const a = page.locator(`footer a[aria-label="${name}"]`).first();
      await expect(a, name).toBeAttached();
      expect(await a.getAttribute('href'), name).toMatch(/^https:\/\//);
    }
  });

  // الشروط والأحكام بالعربي بتفتح وفيها كلام
  test('Terms & Conditions opens (Arabic)', async ({ landing, page, health }) => {
    await landing.open('ar');
    await page.locator('footer a[href*="terms-and-conditions"]').first().click();
    await expect(page).toHaveURL(/terms-and-conditions/);
    await expect(page.locator('main, body').first()).toContainText(/[؀-ۿ]{3,}/);
    await health.expectHealthy();
  });

  // (BUG R2) صفحة الشروط والأحكام في /en محتواها بالعربي
  test('(BUG R2) English Terms & Conditions are in English', async ({ page }) => {
    test.fail(true, 'R2 – /en/terms-and-conditions content is in Arabic (Data)');
    knownBug('R2', 'English Terms & Conditions page shows Arabic content');
    await page.goto('/en/terms-and-conditions');
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await expect(page.getByText(/Terms|الشروط/).first()).toBeVisible({ timeout: 30_000 });
    const text = await page.locator('body').innerText();
    const arabic = (text.match(/[؀-ۿ]/g) ?? []).length;
    const latin = (text.match(/[A-Za-z]/g) ?? []).length;
    expect(arabic, `Arabic letters ${arabic} vs Latin ${latin}`).toBeLessThan(latin / 10);
  });
});
