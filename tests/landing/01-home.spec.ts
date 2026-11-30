// صفحة اللاندنج – الصفحة نفسها: اللغتين، كل السكاشن، الهيدر، التابات والأكورديون، الصور، مفيش أخطاء.
// زائر جديد من غير لوجين.
import { test, expect, knownBug } from '../../src/landing/fixtures';
import { SECTIONS } from '../../src/landing/LandingPage';
import { expectNoRawI18nKeys, expectNoNullText } from '../../src/utils/pageHealth';

test.describe('Landing – page & languages', () => {
  // العربي هو الافتراضي: lang=ar و dir=rtl وعنوان الصفحة بالعربي
  test('Arabic is the default (lang=ar, dir=rtl, Arabic title)', async ({ landing, page, health }) => {
    await landing.open('ar');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
    await expect(page).toHaveTitle(/كيوي/);
    await health.expectHealthy();
  });

  // /en بالإنجليزي: lang=en و dir=ltr وعنوان الصفحة Kiwi
  test('English page (/en) is LTR with an English title', async ({ landing, page, health }) => {
    await landing.open('en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('html')).not.toHaveAttribute('dir', 'rtl');
    await expect(page).toHaveTitle(/Kiwi/);
    await health.expectHealthy();
  });

  // كل السكاشن موجودة وليها عنوان (h2 جوه السكشن)، في اللغتين.
  // سكشن "لأصحاب الأعمال" (#for-providers) مالوش h2 – ده متغطي في تست البج N11 تحت، فمش داخل هنا.
  for (const lang of ['ar', 'en'] as const) {
    test(`all sections are present with a heading (${lang})`, async ({ landing }) => {
      await landing.open(lang);
      for (const id of SECTIONS) {
        const s = landing.section(id);
        await expect(s, `section #${id}`).toBeAttached();
        if (id !== 'hero' && id !== 'for-providers') {
          await expect(s.locator('h1, h2').first(), `heading of #${id}`).not.toBeEmpty();
        }
      }
      await expect(landing.section('hero').locator('h1')).toBeVisible();
      await expect(landing.section('for-providers')).not.toBeEmpty();
    });
  }

  // (BUG N11) سكشن "لأصحاب الأعمال" (#for-providers) مالوش عنوان h2 (كل السكاشن التانية ليها) – accessibility / SEO
  test('(BUG N11) the "For business owners" section has a heading', async ({ landing }) => {
    test.fail(true, 'N11 – section#for-providers has no h1/h2 heading (FE, Low – accessibility/SEO)');
    knownBug('N11', '"For business owners" section has no heading element (screen readers / SEO)');
    await landing.open('en');
    await expect(landing.section('for-providers').locator('h1, h2')).not.toHaveCount(0, { timeout: 5_000 });
  });

  for (const lang of ['ar', 'en'] as const) {
    // مفيش translation keys خام ولا null/undefined ظاهرين، ومفيش صور مكسورة
    test(`no raw i18n keys, null text or broken images (${lang})`, async ({ landing, page }) => {
      await landing.open(lang);
      // ننزل لآخر الصفحة عشان الصور اللي lazy تحمّل
      for (const id of SECTIONS) {
        await landing.section(id).scrollIntoViewIfNeeded();
      }
      await page.waitForLoadState('networkidle').catch(() => undefined);
      await expectNoRawI18nKeys(page);
      await expectNoNullText(page);
      const broken = await page
        .locator('img')
        .evaluateAll((imgs) =>
          (imgs as HTMLImageElement[])
            .filter((i) => i.complete && i.naturalWidth === 0 && i.src)
            .map((i) => i.src),
        );
      expect(broken, `broken images:\n${broken.join('\n')}`).toEqual([]);
    });
  }

  // اختيار اللغة من الهيدر: English ← /en ، العربية ← /
  test('language switcher moves between Arabic and English', async ({ landing, page }) => {
    await landing.open('ar');
    await landing.switchLanguage('English');
    await expect(page).toHaveURL(/\/en(\/|$|\?|#)/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await landing.switchLanguage('العربية');
    await expect(page.locator('html')).toHaveAttribute('lang', 'ar');
    await expect(page).not.toHaveURL(/\/en(\/|$)/);
  });
});

test.describe('Landing – header & navigation', () => {
  // لينكات الهيدر بتنزل للسكشن بتاعها
  const NAV: { name: RegExp; section: (typeof SECTIONS)[number] }[] = [
    { name: /^Who It's For$/i, section: 'who-its-for' },
    { name: /^FAQ$/i, section: 'faq' },
    { name: /^Contact$/i, section: 'contact' },
  ];
  for (const n of NAV) {
    test(`header "${n.name.source.replace(/[\^$]/g, '')}" scrolls to #${n.section}`, async ({ landing }) => {
      await landing.open('en');
      await landing.navButton(n.name).click();
      await expect(landing.section(n.section)).toBeInViewport({ ratio: 0.05, timeout: 10_000 });
    });
  }

  // "Get Kiwi Client App" بينزل لسكشن التحميل (final-cta)
  test('"Get Kiwi Client App" scrolls to the download section', async ({ landing, page }) => {
    await landing.open('en');
    await page.getByTestId('home-hero-get-app').click();
    await expect(landing.section('final-cta')).toBeInViewport({ ratio: 0.05, timeout: 10_000 });
  });

  // اللوجو بيرجّع للرئيسية
  test('the logo links back to the home page', async ({ landing }) => {
    await landing.open('en');
    await expect(landing.header.getByRole('link', { name: 'Kiwi' }).first()).toHaveAttribute(
      'href',
      /^\/en\/?$/,
    );
  });

  // زرار الهيدر للبروفايدر (زائر من غير لوجين) بيودّي على التسجيل/الدخول، مش على الداشبورد
  test('header business button sends a signed-out visitor to sign-up / sign-in', async ({
    landing,
    page,
  }) => {
    await landing.open('ar');
    const btn = page.getByTestId('home-header-list-business');
    await expect(btn).toBeVisible();
    await btn.click();
    await expect(page).toHaveURL(/sign-up|sign-in/, { timeout: 30_000 });
  });
});

test.describe('Landing – interactive sections', () => {
  // "كيف يعمل": تاب العملاء مفتوح ← تاب أصحاب الأعمال بيبدّل اللوحة
  test('"How it works" tabs switch between clients and business', async ({ landing, page }) => {
    await landing.open('en');
    const clients = page.locator('#how-it-works-tab-clients');
    const business = page.locator('#how-it-works-tab-business');
    await expect(clients).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#how-it-works-panel-clients')).toBeVisible();
    await business.click();
    await expect(business).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#how-it-works-panel-business')).toBeVisible();
    await expect(page.locator('#how-it-works-panel-clients')).toBeHidden();
  });

  // فئات العناية: الضغط على فئة بيفتح اللوحة بتاعتها.
  // الصفحة فيها smooth scroll (Lenis): لو الضغطة حصلت والصفحة لسه بتتحرك بتضيع (ده سبب الـ flaky في أول رن)،
  // فبننزل للسكشن ونستنى الحركة تخلص، وبنعيد الضغطة لو الحالة ماتغيرتش. الفتح نفسه بياخد ~1 ثانية (animation).
  test('care categories expand the clicked category', async ({ landing, page }) => {
    await landing.open('en');
    await expect(page.locator('#care-category-trigger-hair')).toHaveAttribute('aria-expanded', 'true');
    await landing.scrollTo('care-categories');
    await page.waitForTimeout(1_500);
    for (const c of ['beard', 'skin']) {
      const trigger = page.locator(`#care-category-trigger-${c}`);
      await expect(async () => {
        if ((await trigger.getAttribute('aria-expanded')) !== 'true') {
          await trigger.click();
        }
        await expect(trigger).toHaveAttribute('aria-expanded', 'true', { timeout: 4_000 });
      }).toPass({ timeout: 20_000 });
      await expect(page.locator(`#care-category-panel-${c}`)).toBeVisible();
    }
  });

  // الأسئلة الشائعة: السؤال بيفتح ويقفل
  test('FAQ items open and close', async ({ landing }) => {
    await landing.open('en');
    const items = landing.section('faq').locator('button[aria-expanded]');
    expect(await items.count(), 'FAQ has questions').toBeGreaterThan(2);
    const q = items.first();
    const before = await q.getAttribute('aria-expanded');
    await q.click();
    await expect(q).toHaveAttribute('aria-expanded', before === 'true' ? 'false' : 'true');
    await q.click();
    await expect(q).toHaveAttribute('aria-expanded', before ?? 'false');
  });
});
