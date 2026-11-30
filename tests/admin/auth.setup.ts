// خطوة setup للأدمن – بتشتغل قبل كل تستات الأدمن والربط.
// بتدخل لوحة الأدمن مرة واحدة وتحفظ السيشن في .auth/admin.json عشان باقي التستات تفتح على طول.
//   1) لو فيه سيشن محفوظ ولسه شغال → بتستخدمه.
//   2) غير كده → بتدخل بـ ADMIN_EMAIL و ADMIN_PASSWORD من .env.
// FORCE_LOGIN=true بيتجاهل السيشن المحفوظ.
import { test as setup, expect, Browser, Page } from '@playwright/test';
import * as fs from 'fs';
import * as path from 'path';
import { adminEnv, ADMIN_AUTH_FILE } from '../../src/admin/adminEnv';
import { AdminLogin, ensureAdminLanguage } from '../../src/admin/AdminPages';
import { ADMIN_LANG, extractDictionaries, saveDictionaries } from '../../src/admin/adminI18n';

/** بيفتح /dashboard بالسيشن المحفوظ – لو مارجعش على /login يبقى لسه شغال */
async function savedSessionStillValid(browser: Browser): Promise<boolean> {
  if (!fs.existsSync(ADMIN_AUTH_FILE) || process.env.FORCE_LOGIN === 'true') {
    return false;
  }
  const ctx = await browser.newContext({ storageState: ADMIN_AUTH_FILE, baseURL: adminEnv.baseURL });
  const page = await ctx.newPage();
  await page.goto('/dashboard').catch(() => undefined);
  // التوكن بينتهي بعد فترة – والأدمن ساعات بياخد أكتر من 3 ثواني عشان يرجّع على /login.
  // فبنستنى يا إما الهيدر بتاع الداشبورد يظهر، يا إما يرجع على /login (لحد 30 ثانية)، وبعدها نتأكد تاني.
  const ok = await Promise.race([
    page.waitForURL(/\/login/, { timeout: 30_000 }).then(() => false),
    page
      .locator('header button[aria-haspopup="menu"]')
      .first()
      .waitFor({ state: 'visible', timeout: 30_000 })
      .then(() => true),
  ]).catch(() => false);
  await page.waitForTimeout(3_000);
  const stillIn = ok && !/\/login/.test(page.url());
  await ctx.close();
  return stillIn;
}

/** لغة الرن + قاموس الترجمة (en / ar) من ملف الـ JS بتاع الأدمن ← .auth/admin-i18n.json */
async function prepareRun(page: Page): Promise<void> {
  await ensureAdminLanguage(page, ADMIN_LANG);
  try {
    saveDictionaries(await extractDictionaries(page, page.request));
  } catch (e) {
    // الرن العربي محتاج القاموس (عشان يلاقي الزراير بالعربي) – الإنجليزي يقدر يكمّل من غيره
    if (ADMIN_LANG === 'ar') {
      throw e;
    }
    console.warn(`[admin-setup] could not read the admin translations: ${String(e)}`);
  }
}

setup('login admin', async ({ page, browser }, testInfo) => {
  setup.setTimeout(3 * 60_000);
  fs.mkdirSync(path.dirname(ADMIN_AUTH_FILE), { recursive: true });
  if (await savedSessionStillValid(browser)) {
    testInfo.annotations.push({ type: 'session', description: 'reused saved admin session' });
    // لغة الرن (ADMIN_LANG) بتتحفظ في بروفايل الأدمن ← نختارها ونحفظ السيشن تاني، ونقرا قاموس الترجمة
    const ctx = await browser.newContext({ storageState: ADMIN_AUTH_FILE, baseURL: adminEnv.baseURL });
    const p = await ctx.newPage();
    await prepareRun(p);
    await expect(p, 'admin session is still signed in').not.toHaveURL(/\/login/);
    await ctx.storageState({ path: ADMIN_AUTH_FILE });
    await ctx.close();
    return;
  }
  if (!adminEnv.email || !adminEnv.password) {
    throw new Error('اكتبي ADMIN_EMAIL و ADMIN_PASSWORD في ملف .env (مش بيترفعوا على GitHub)');
  }
  await new AdminLogin(page).login(adminEnv.email, adminEnv.password);
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 60_000 });
  await prepareRun(page);
  await page.context().storageState({ path: ADMIN_AUTH_FILE });
});
