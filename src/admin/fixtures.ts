/**
 * Fixtures تستات الأدمن – التستات بتعمل import لـ test من هنا.
 * فيه: list('stores') لأي شاشة جدول، health لفحص الـ crash / 5xx، و adminApi للـ API بتوكن الأدمن.
 */
import { test as base, expect, Browser, Page } from '@playwright/test';
import { adminEnv, ADMIN_AUTH_FILE } from './adminEnv';
import { PageHealth } from '../utils/pageHealth';
import { AdminList, ADMIN_LISTS, AdminListName, AdminLogin } from './AdminPages';
import { withStableGoto } from '../utils/stableGoto';
import { ADMIN_LANG } from './adminI18n';

type AdminFixtures = {
  /** بيراقب الصفحة: أي crash أو JS error أو API رجّع 5xx */
  health: PageHealth;
  /** list('businessCategories') → AdminList جاهزة */
  list: (name: AdminListName) => AdminList;
};

export const test = base.extend<AdminFixtures>({
  page: async ({ page }, use) => {
    await prepareAdminPage(page);
    await use(page);
  },
  health: async ({ page }, use) => use(new PageHealth(page)),
  list: async ({ page }, use) => {
    await use((name) => new AdminList(page, ADMIN_LISTS[name].key, ADMIN_LISTS[name].path));
  },
});

export { expect };

/**
 * صفحة أدمن جديدة في context لوحده (بالسيشن المحفوظ) – للتنضيف في afterAll وتستات الربط.
 * اقفليها بـ await page.context().close()
 */
export async function openAdminPage(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({
    storageState: ADMIN_AUTH_FILE,
    baseURL: adminEnv.baseURL,
    viewport: { width: 1440, height: 900 },
    locale: ADMIN_LANG === 'ar' ? 'ar-EG' : 'en-US',
    timezoneId: 'Africa/Cairo',
    permissions: ['notifications'],
  });
  const page = await ctx.newPage();
  await prepareAdminPage(page);
  await ensureSignedIn(page);
  return page;
}

/**
 * لو السيشن المحفوظ انتهى (التوكن بيخلص بعد حوالي ساعة) بيعمل login تاني من .env ويحفظ السيشن الجديد،
 * بدل ما كل التستات تفتح على صفحة الدخول وتقع.
 */
async function ensureSignedIn(page: Page): Promise<void> {
  await page.goto('/dashboard');
  const signedOut = await Promise.race([
    page.waitForURL(/\/login/, { timeout: 30_000 }).then(() => true),
    page
      .locator('header button[aria-haspopup="menu"]')
      .first()
      .waitFor({ state: 'visible', timeout: 30_000 })
      .then(() => false),
  ]).catch(() => false);
  if (!signedOut) {
    return;
  }
  if (!adminEnv.email || !adminEnv.password) {
    throw new Error('The admin session expired and ADMIN_EMAIL / ADMIN_PASSWORD are not in .env');
  }
  await new AdminLogin(page).login(adminEnv.email, adminEnv.password);
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 });
  await page.context().storageState({ path: ADMIN_AUTH_FILE });
}

/**
 * تجهيز أي صفحة أدمن قبل ما تفتح:
 *  - لغة الرن ADMIN_LANG (en / ar) في localStorage.i18nextLng – واللغة نفسها بتتحفظ في بروفايل الأدمن من admin-setup
 *  - نافذة "Enable notifications" ماتظهرش: الأدمن بيحفظ آخر مرة ظهرت في notification_dialog_last_shown
 *    (ولو ظهرت برضه بندوس "Not now" أوتوماتيك – من غيرها التستات بتقف مستنية زي ما حصل في أول رن)
 *  - page.goto بيستنى DOMContentLoaded بس وبيعيد لو النت قطع (staging بطيء)
 */
export async function prepareAdminPage(page: Page): Promise<void> {
  const lang = ADMIN_LANG;
  await page.addInitScript((lang) => {
    try {
      window.localStorage.setItem('i18nextLng', lang);
      window.localStorage.setItem('notification_dialog_last_shown', String(Date.now()));
    } catch {
      /* ignore */
    }
  }, lang);
  await page.addLocatorHandler(
    page.getByRole('alertdialog', { name: /Enable notifications|تفعيل الإشعارات/ }),
    async (d) => {
      await d.getByRole('button', { name: /Not now|ليس الآن/ }).click();
    },
  );
  withStableGoto(page);
}
