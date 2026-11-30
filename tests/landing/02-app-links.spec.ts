// صفحة اللاندنج – لينكات تحميل التطبيقات.
// أندرويد (Google Play) اتقبل ← لازم يشتغل: تطبيق العميل com.moontech.kiwiv2 وتطبيق البروفايدر com.moontech.kiwiprovider.
// آبل (App Store) لسه ماتقبلش ← اللينك لسه https://apps.apple.com/ فاضي: متعلّم known bug R1
//   وأول ما آبل تقبل التطبيقات وتحطوا اللينكات: اكتبي LANDING_IOS_READY=true في .env والتست يبقى عادي.
import { test, expect, knownBug } from '../../src/landing/fixtures';
import { landingEnv } from '../../src/landing/landingEnv';

const PLAY = (id: string) =>
  new RegExp(`^https://play\\.google\\.com/store/apps/details\\?id=${id.replace(/\./g, '\\.')}(&|$)`);

test.describe('Landing – Android (Google Play) links', () => {
  for (const lang of ['ar', 'en'] as const) {
    // كل لينكات Google Play رايحة لواحد من التطبيقين بس، والاتنين موجودين
    test(`every Google Play link points to the client or provider app (${lang})`, async ({ landing }) => {
      await landing.open(lang);
      const hrefs = await landing.playLinks.evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
      expect(hrefs.length, 'Google Play links on the page').toBeGreaterThan(0);
      for (const h of hrefs) {
        expect(
          PLAY(landingEnv.android.client).test(h) || PLAY(landingEnv.android.provider).test(h),
          `unexpected Google Play link: ${h}`,
        ).toBe(true);
      }
      expect(
        hrefs.some((h) => PLAY(landingEnv.android.client).test(h)),
        'client app link',
      ).toBe(true);
      expect(
        hrefs.some((h) => PLAY(landingEnv.android.provider).test(h)),
        'provider app link',
      ).toBe(true);
    });
  }

  // سكشن "لمين كيوي": العميل بيحمّل تطبيق العميل وصاحب النشاط بيحمّل تطبيق البروفايدر
  test('"Who it\'s for" offers both the client and the provider app', async ({ landing }) => {
    await landing.open('en');
    const s = landing.section('who-its-for');
    await expect(s.locator(`a[href*="id=${landingEnv.android.client}"]`).first()).toBeAttached();
    await expect(s.locator(`a[href*="id=${landingEnv.android.provider}"]`).first()).toBeAttached();
  });

  // سكشن التحميل الأخير (final-cta) بيحمّل تطبيق العميل
  test('the final download section links the client app', async ({ landing }) => {
    await landing.open('en');
    await expect(
      landing.section('final-cta').locator(`a[href*="id=${landingEnv.android.client}"]`).first(),
    ).toBeAttached();
  });

  // كل لينكات المتاجر بتفتح في تاب جديد
  test('store links open in a new tab', async ({ landing }) => {
    await landing.open('en');
    for (const l of [landing.playLinks, landing.appStoreLinks]) {
      const targets = await l.evaluateAll((as) => as.map((a) => a.getAttribute('target')));
      for (const t of targets) {
        expect(t, 'target').toBe('_blank');
      }
    }
  });

  // الضغط على Google Play بيفتح صفحة التطبيق على play.google.com فعلاً
  test('clicking Google Play opens the app page on play.google.com', async ({ landing, page }) => {
    await landing.open('en');
    const link = landing.section('final-cta').locator('a[href*="play.google.com"]').first();
    await landing.scrollTo('final-cta');
    const [popup] = await Promise.all([page.waitForEvent('popup'), link.click()]);
    await popup.waitForLoadState('domcontentloaded').catch(() => undefined);
    expect(popup.url()).toMatch(/play\.google\.com\/store\/apps\/details\?id=/);
    await popup.close();
  });
});

test.describe('Landing – iOS (App Store) links', () => {
  // (BUG R1) لينكات App Store لسه https://apps.apple.com/ من غير صفحة التطبيق (آبل لسه ماقبلتش)
  test('(BUG R1) every App Store link opens a real app page', async ({ landing }) => {
    if (!landingEnv.iosReady) {
      test.fail(
        true,
        'R1 – App Store links are still the bare https://apps.apple.com/ (iOS apps not approved yet)',
      );
      knownBug('R1', 'App Store links point to https://apps.apple.com/ – iOS apps not approved yet');
    }
    await landing.open('en');
    const hrefs = await landing.appStoreLinks.evaluateAll((as) =>
      as.map((a) => a.getAttribute('href') ?? ''),
    );
    expect(hrefs.length, 'App Store links on the page').toBeGreaterThan(0);
    for (const h of hrefs) {
      expect(h, 'App Store link').toMatch(/^https:\/\/apps\.apple\.com\/[a-z]{2}\/app\/[^/]+\/id\d+/);
    }
  });
});
