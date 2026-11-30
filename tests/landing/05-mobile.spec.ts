// صفحة اللاندنج على موبايل أندرويد (Pixel 7) – بتشتغل في مشروع landing-mobile بس (@mobile).
// المنيو بتفتح، مفيش scroll بالعرض، ولينكات Google Play ظاهرة ومتاحة للضغط.
import { test, expect } from '../../src/landing/fixtures';
import { SECTIONS } from '../../src/landing/LandingPage';
import { landingEnv } from '../../src/landing/landingEnv';

test.describe('Landing – Android phone @mobile', () => {
  for (const lang of ['ar', 'en'] as const) {
    // مفيش حاجة طالعة برا عرض الشاشة
    test(`no horizontal scroll (${lang}) @mobile`, async ({ landing, page }) => {
      await landing.open(lang);
      for (const id of SECTIONS) {
        await landing.section(id).scrollIntoViewIfNeeded();
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, 'page is wider than the screen by').toBeLessThanOrEqual(1);
    });
  }

  // زرار المنيو (☰) بيفتح لينكات السكاشن
  test('the menu button opens the navigation @mobile', async ({ landing, page }) => {
    await landing.open('en');
    const menu = landing.header
      .getByRole('button', { name: /Open menu|فتح القائمة/ })
      .filter({ visible: true })
      .first();
    await expect(menu).toBeVisible();
    await menu.click();
    const nav = page.getByRole('dialog').or(page.locator('[role="menu"][data-state="open"]')).first();
    await expect(nav).toBeVisible();
    await expect(nav.getByText(/FAQ/).first()).toBeVisible();
    await expect(nav.getByText(/Contact/).first()).toBeVisible();
  });

  // لينكات Google Play ظاهرة على الموبايل
  test('Google Play buttons are visible and tappable @mobile', async ({ landing }) => {
    await landing.open('en');
    await landing.scrollTo('final-cta');
    const link = landing.section('final-cta').locator(`a[href*="id=${landingEnv.android.client}"]`).first();
    await expect(link).toBeVisible();
    const box = await link.boundingBox();
    expect(box?.height ?? 0, 'tap target height').toBeGreaterThanOrEqual(32);
  });

  // فورم التواصل بيتملي ويتبعت على الموبايل (validation بس – من غير إرسال حقيقي)
  test('contact form validates on mobile @mobile', async ({ landing }) => {
    await landing.open('en');
    await landing.scrollTo('contact');
    await landing.contactSubmit.click();
    await expect(landing.contactErrors.first()).toBeVisible();
  });
});
