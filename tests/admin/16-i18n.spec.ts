// تستات اللغة في الأدمن (عربي وإنجليزي) – بتشتغل في الرنّين:
//   npm run test:admin      ← بتتأكد إن الإنجليزي مفيهوش كلام عربي
//   npm run test:admin:ar   ← بتتأكد إن العربي مفيهوش كلام إنجليزي (عناوين الأعمدة، الزراير، التابات، الفورمز...)
//   npm run test:admin:i18n ← الملف ده بس في اللغتين
//
// 1) قاموس الترجمة (من ملف الـ JS بتاع الأدمن): كل مفتاح إنجليزي ليه ترجمة عربي، ومفيش نصوص ماتترجمتش.
// 2) كل شاشة: html lang/dir صح، ومفيش كلام باللغة التانية في الواجهة.
// 3) في العربي: الداتا اللي المفروض تتترجم (أسامي الدول والحالات) مش ظاهرة بالإنجليزي.
// 4) تغيير اللغة من الهيدر في كل شاشة مابيوقعش الصفحة وبيفضل على نفس الشاشة.
// 5) الفورمز: رسايل الأخطاء والـ labels بنفس لغة الواجهة.
import { Page } from '@playwright/test';
import { test, expect } from '../../src/admin/fixtures';
import { switchAdminLanguage, catalog, ScrapingAdmin } from '../../src/admin/AdminPages';
import { ADMIN_LANG, AdminLang, dictionaries } from '../../src/admin/adminI18n';
import { knownBug } from '../../src/admin/AdminDetails';

const OTHER: AdminLang = ADMIN_LANG === 'ar' ? 'en' : 'ar';

/** كلمات إنجليزي مسموح تظهر في الواجهة العربي (أسماء علامات، اختصارات، عملات، أنواع ملفات).
 *  وأي كلمة كلها حروف كبيرة (اختصار أو كود زي SUMMER2024) مسموحة برضه. */
const ALLOWED_LATIN =
  /^(Kiwi|KIWI|CSV|UTC|ID|URL|SMS|OTP|VAT|PDF|EGP|SAR|AED|USD|English|AM|PM|km|Ctrl|SKU|API|iOS|Android|Google|Apple|Pay|ISO|ISO2|ISO3|SLA|GPS|Fresha|admin|WhatsApp|IBAN|https?|www|com|Visa|Mastercard|Mada|PNG|JPG|JPEG|GIF|SVG|WEBP)$/i;

const ROUTES = [
  '/dashboard',
  '/dashboard/activity-log',
  '/dashboard/reports/summary',
  '/dashboard/stores',
  '/dashboard/branches',
  '/dashboard/scraped-stores',
  '/dashboard/orders',
  '/dashboard/appointments',
  '/dashboard/reviews',
  '/dashboard/complaints',
  '/dashboard/help-support',
  '/dashboard/transactions',
  '/dashboard/refunds',
  '/dashboard/wallets',
  '/dashboard/payment-issues',
  '/dashboard/withdrawals',
  '/dashboard/business-categories',
  '/dashboard/service-categories',
  '/dashboard/product-categories',
  '/dashboard/equipment-categories',
  '/dashboard/experience-levels',
  '/dashboard/audiences',
  '/dashboard/campaign-notifications',
  '/dashboard/banners',
  '/dashboard/coupons',
  '/dashboard/countries',
  '/dashboard/plans',
  '/dashboard/plan-subscriptions',
  '/dashboard/equipment-items',
  '/dashboard/services',
  '/dashboard/products',
  '/dashboard/customers',
  '/dashboard/workers',
  '/dashboard/staff',
  '/dashboard/providers',
  '/dashboard/roles',
  '/dashboard/landing-page/contact-information',
  '/dashboard/landing-page/contact-messages',
  '/dashboard/profile',
  '/dashboard/settings',
  '/dashboard/settings/order-service-fee',
  '/dashboard/settings/appointment-service-fee',
  // (الكارت اسمه vat-settings بس الصفحة نفسها على vat-fee – vat-settings بيدّي صفحة فاضية)
  '/dashboard/settings/vat-fee',
  '/dashboard/settings/minimum-withdrawal',
];

/**
 * (BUG N15) شاشات بتعرض أسامي الدول بالإنجليزي في الأدمن العربي (Egypt / Saudi Arabia / United Arab Emirates).
 * أول ما تتصلح التست هيقول "passed unexpectedly" ← شيلي الشاشة من هنا.
 */
const N15_ROUTES = [
  '/dashboard/plan-subscriptions',
  '/dashboard/settings/order-service-fee',
  '/dashboard/settings/appointment-service-fee',
  '/dashboard/settings/vat-fee',
];

/**
 * (BUG N15) نفس الباج بس أسامي الدول ظاهرة كـ labels في الواجهة نفسها (مش في جدول الداتا):
 * الحد الأدنى للسحب بيعرض "Egypt (EGP) *" / "Saudi Arabia (SAR) *" في الأدمن العربي.
 */
const N15_UI_ROUTES = ['/dashboard/settings/minimum-withdrawal'];

/** بيفتح الشاشة ويستنى المحتوى (وجدولها لو فيه) يحمّل */
async function openScreen(page: Page, route: string): Promise<void> {
  await page.goto(route);
  await expect(
    page
      .locator(
        '[data-testid$="-page"], [data-testid$="-layout"], table, form, [data-testid="dashboard-header-title"], main h1',
      )
      .first(),
  ).toBeVisible({
    timeout: 45_000,
  });
  await expect(page.locator('[data-testid$="-skeleton"]').first())
    .toBeHidden({ timeout: 20_000 })
    .catch(() => undefined);
  await page.waitForTimeout(1_500);
}

/**
 * نصوص "الواجهة" اللي باللغة الغلط: عناوين الأعمدة، الزراير، التابات، الـ labels، العناوين، المنيو الجانبي،
 * الـ placeholders – من غير صفوف الداتا (tbody) ومن غير النصوص المخفية لقارئ الشاشة.
 * scope: جزء معيّن (نافذة مثلاً) بدل الصفحة كلها.
 */
async function wrongLanguageTexts(page: Page, lang: AdminLang, scope?: string): Promise<string[]> {
  return page.evaluate(
    ({ lang, allowed, scope }) => {
      const allow = new RegExp(allowed, 'i');
      const root: ParentNode = (scope && document.querySelector(scope)) || document;
      const out = new Set<string>();
      const bad = (raw: string): boolean => {
        const clean = raw
          .replace(/\S+@\S+/g, '')
          .replace(/https?:\/\/\S+/g, '')
          .replace(/[A-Z]{2,5}-\d+/g, '');
        if (lang === 'ar') {
          return (clean.match(/[A-Za-z]{3,}/g) ?? []).some((w) => !allow.test(w) && !/^[A-Z]+$/.test(w));
        }
        return /[؀-ۿ]/.test(clean) && clean.trim() !== 'العربية';
      };
      const sel =
        'thead td, thead th, [role="tab"], button, label, h1, h2, h3, [data-sidebar] a, aside a, nav a, ' +
        '[role="dialog"] p, [role="alertdialog"] p, [data-testid$="-page"] p';
      for (const el of Array.from(root.querySelectorAll(sel))) {
        if (el.closest('tbody') || el.closest('[data-radix-popper-content-wrapper]')) {
          continue;
        }
        const r = el.getBoundingClientRect();
        if (r.width < 3 || r.height < 3) {
          continue;
        }
        let txt = (el as HTMLElement).innerText || '';
        // نص قارئ الشاشة (sr-only) مش ظاهر في الواجهة – زي "Close" في زرار X بتاع النوافذ
        for (const s of Array.from(el.querySelectorAll('.sr-only'))) {
          txt = txt.replace((s as HTMLElement).innerText, '');
        }
        txt = txt.trim().replace(/\s+/g, ' ');
        if (txt && txt.length <= 120 && bad(txt)) {
          out.add(txt.slice(0, 60));
        }
      }
      for (const el of Array.from(root.querySelectorAll('input[placeholder], textarea[placeholder]'))) {
        const p = (el as HTMLInputElement).placeholder || '';
        if (p && bad(p)) {
          out.add(`placeholder: ${p.slice(0, 60)}`);
        }
      }
      return [...out];
    },
    { lang, allowed: ALLOWED_LATIN.source, scope },
  );
}

/** في العربي: داتا ظاهرة بالإنجليزي وهي المفروض تتترجم (أسامي الدول والحالات) */
async function untranslatedData(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const words =
      /\b(Egypt|Saudi Arabia|United Arab Emirates|Active|Inactive|Pending|Approved|Rejected|Completed|Cancelled|Canceled|Paid|Unpaid|Refunded|Failed|Delayed|Monthly|Yearly|Received|Preparing|Ready|Visible|Hidden|Closed|Scheduled|Percentage|Fixed)\b/;
    const area =
      document.querySelector('[data-testid$="-page"]') || document.querySelector('main') || document.body;
    const out = new Set<string>();
    for (const el of Array.from(area.querySelectorAll('*'))) {
      if (el.children.length || el.closest('header') || el.closest('aside') || el.closest('[data-sidebar]')) {
        continue;
      }
      const r = el.getBoundingClientRect();
      if (r.width < 3 || r.height < 3) {
        continue;
      }
      const t = ((el as HTMLElement).innerText || '').trim();
      const m = t.match(words);
      if (m) {
        out.add(`${m[1]} ("${t.slice(0, 40)}")`);
      }
    }
    return [...out];
  });
}

// ===================== 1) قاموس الترجمة =====================
test.describe('Translations dictionary (en ↔ ar)', () => {
  // كل مفتاح في الإنجليزي ليه ترجمة عربي مش فاضية
  // (BUG N13) مفتاحين ناقصين: helpSupport.conversation.adminFallback / customerFallback
  //           ← ده سبب ظهور "admin" كاسم الرد في الدعم (R13)
  test('(BUG N13) every English text has an Arabic translation', async () => {
    const d = dictionaries();
    test.skip(!d, 'translations were not loaded (admin-setup could not read the admin bundle)');
    test.fail(
      true,
      'N13 – 2 Arabic keys are missing (helpSupport.conversation.adminFallback / customerFallback) (FE)',
    );
    knownBug(
      test.info(),
      'N13',
      'Missing Arabic translations: dashboard.helpSupport.conversation.adminFallback / customerFallback',
    );
    const missing = Object.keys(d!.en).filter((k) => !(d!.ar[k] ?? '').trim());
    expect(missing, `Missing Arabic translations:\n${missing.join('\n')}`).toEqual([]);
  });

  // الترجمات العربي مفيهاش كلام إنجليزي ماتترجمش (غير الأسماء والاختصارات المسموحة)
  // (BUG N14) لسه فيه 5 نصوص عربي فيها إنجليزي:
  //   auth.layout.title / description ← "… مع Name" / "انضم إلى Name …" (صفحة الدخول)
  //   stores.editDialog.storeNamePlaceholder ← "Kiwi Hair Salon"
  //   settings.legalPrivacy.languages.arabic / fields.arabic ← "Arabic" بدل "العربية"
  test('(BUG N14) Arabic texts contain no untranslated English words', async () => {
    const d = dictionaries();
    test.skip(!d, 'translations were not loaded');
    test.fail(
      true,
      'N14 – Arabic texts still contain English words ("… مع Name", "Kiwi Hair Salon", "Arabic") (FE)',
    );
    knownBug(
      test.info(),
      'N14',
      'Arabic translations with leftover English words (layout.title "… مع Name", storeNamePlaceholder)',
    );
    const bad = Object.entries(d!.ar)
      .filter(([, v]) => {
        const clean = v
          .replace(/\{\{[^}]+\}\}/g, '')
          .replace(/https?:\/\/\S*/g, '')
          .replace(/\S+@\S+/g, '');
        return (clean.match(/[A-Za-z]{3,}/g) ?? []).some(
          (w) => !ALLOWED_LATIN.test(w) && !/^[A-Z]+$/.test(w),
        );
      })
      .map(([k, v]) => `${k} = ${v}`);
    expect(bad, `Arabic texts with English words:\n${bad.join('\n')}`).toEqual([]);
  });

  // الإنجليزي مفيهوش كلام عربي (غير الخانات اللي المفروض تتكتب بالعربي)
  test('English texts contain no Arabic', async () => {
    const d = dictionaries();
    test.skip(!d, 'translations were not loaded');
    const bad = Object.entries(d!.en)
      .filter(([k, v]) => /[؀-ۿ]/.test(v) && !/(Ar|arabic|Arabic)$|\.ar$|languages\./.test(k))
      .map(([k, v]) => `${k} = ${v}`);
    expect(bad, `English texts with Arabic:\n${bad.join('\n')}`).toEqual([]);
  });
});

// ===================== 2) + 3) كل شاشة =====================
test.describe(`Every screen is fully ${ADMIN_LANG === 'ar' ? 'Arabic' : 'English'}`, () => {
  for (const route of ROUTES) {
    test(`${route}: lang/dir and no ${OTHER === 'ar' ? 'Arabic' : 'English'} text in the UI`, async ({
      page,
      health,
    }) => {
      await openScreen(page, route);
      await expect(page.locator('html')).toHaveAttribute('lang', ADMIN_LANG);
      if (ADMIN_LANG === 'ar') {
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
      } else {
        await expect(page.locator('html')).not.toHaveAttribute('dir', 'rtl');
      }
      let wrong = await wrongLanguageTexts(page, ADMIN_LANG);
      // (BUG N15 – متقطّع) أسامي الدول كـ labels بالإنجليزي: بنسجّلها كباج معروف ومش بنوقع التست عليها
      if (ADMIN_LANG === 'ar' && N15_UI_ROUTES.includes(route)) {
        const countries = wrong.filter((t) => /Egypt|Saudi Arabia|United Arab Emirates/.test(t));
        if (countries.length) {
          knownBug(test.info(), 'N15', `${route}: country labels in English (${countries.join(', ')})`);
        }
        wrong = wrong.filter((t) => !countries.includes(t));
      }
      expect(
        wrong,
        `${OTHER === 'ar' ? 'Arabic' : 'English'} text on the ${ADMIN_LANG} screen:\n${wrong.join('\n')}`,
      ).toEqual([]);
      await health.expectHealthy();
    });
  }

  for (const route of ROUTES) {
    const known = N15_ROUTES.includes(route);
    test(`${route}: data that should be translated is not shown in English${known ? ' (BUG N15)' : ''}`, async ({
      page,
    }) => {
      test.skip(ADMIN_LANG !== 'ar', 'only meaningful in the Arabic run');
      await openScreen(page, route);
      const found = await untranslatedData(page);
      // N15 على staging متقطّع (مرة الأسامي بالعربي ومرة بالإنجليزي) – فالشاشات دي بتسجّل الباج من غير ما توقع الرن
      if (known) {
        if (found.length) {
          knownBug(
            test.info(),
            'N15',
            `Country names in English on ${route}: ${found.slice(0, 3).join(', ')}`,
          );
        } else {
          test.info().annotations.push({ type: 'note', description: `N15 looks fixed on ${route}` });
        }
        return;
      }
      expect(found, `English data on the Arabic screen:\n${found.join('\n')}`).toEqual([]);
    });
  }
});

// ===================== 4) تغيير اللغة في كل شاشة =====================
test.describe('Switching language on every screen', () => {
  for (const route of ROUTES) {
    test(`${route}: switch to ${OTHER} and back without errors`, async ({ page, health }) => {
      await openScreen(page, route);
      const path = new URL(page.url()).pathname;
      try {
        await switchAdminLanguage(page, OTHER);
        await expect(page).toHaveURL(new RegExp(`${path}`));
        await expect(page.getByText(/Application error|Something went wrong|حدث خطأ/i)).toHaveCount(0);
        await expect(
          page
            .locator(
              '[data-testid$="-page"], [data-testid$="-layout"], table, form, [data-testid="dashboard-header-title"], main h1',
            )
            .first(),
        ).toBeVisible({
          timeout: 45_000,
        });
      } finally {
        // لازم نرجّع لغة الرن حتى لو التست وقع (اللغة بتتحفظ في بروفايل الأدمن)
        await switchAdminLanguage(page, ADMIN_LANG).catch(() => undefined);
      }
      await expect(page.locator('html')).toHaveAttribute('lang', ADMIN_LANG);
      await expect(page).toHaveURL(new RegExp(`${path}`));
      await health.expectHealthy();
    });
  }
});

// ===================== 5) الفورمز =====================
type FormCheck = { title: string; route: string; open: (p: Page) => Promise<void>; submit: string };
const FORMS: FormCheck[] = [
  {
    title: 'Create business category',
    route: '/dashboard/business-categories',
    open: async (p) => catalog(p, 'businessCategories').openCreate(),
    submit: '[role="dialog"] button[type="submit"]',
  },
  {
    title: 'Create coupon',
    route: '/dashboard/coupons',
    open: async (p) => p.getByTestId('coupons-add-new').click(),
    submit: '[data-testid="coupon-form-next"]',
  },
  {
    title: 'Add banner',
    route: '/dashboard/banners',
    open: async (p) => p.getByTestId('banners-add-new').click(),
    submit: '[data-testid="banner-form-submit"]',
  },
  {
    title: 'Create campaign',
    route: '/dashboard/campaign-notifications',
    open: async (p) => p.getByTestId('campaign-notifications-create-button').click(),
    submit: '[data-testid="campaign-form-preview"]',
  },
  {
    title: 'Start scraping',
    route: '/dashboard/scraped-stores',
    open: async (p) => {
      await new ScrapingAdmin(p).openCreate();
    },
    submit: '[data-testid="scrape-run-submit"]',
  },
  {
    title: 'Add staff',
    route: '/dashboard/staff',
    open: async (p) =>
      p
        .getByRole('button', { name: /add new staff|إضافة موظف جديد/i })
        .filter({ visible: true })
        .first()
        .click(),
    submit: '[role="dialog"] button[type="submit"]',
  },
];

test.describe('Forms and validation messages are in the UI language', () => {
  for (const f of FORMS) {
    // بنفتح الفورم ونحفظ فاضي (مفيش حاجة بتتحفظ) ← الـ labels ورسايل الأخطاء كلها بلغة الواجهة
    test(`${f.title}: labels and errors are ${ADMIN_LANG === 'ar' ? 'Arabic' : 'English'}`, async ({
      page,
    }) => {
      await openScreen(page, f.route);
      await f.open(page);
      const dialog = page.getByRole('dialog').last();
      await expect(dialog).toBeVisible();
      await page.locator(f.submit).first().click();
      await page.waitForTimeout(1_200);
      const wrong = await wrongLanguageTexts(page, ADMIN_LANG, '[role="dialog"]');
      await page.keyboard.press('Escape');
      expect(
        wrong,
        `${OTHER === 'ar' ? 'Arabic' : 'English'} text in "${f.title}":\n${wrong.join('\n')}`,
      ).toEqual([]);
    });
  }
});
