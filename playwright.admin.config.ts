import { defineConfig, devices } from '@playwright/test';
import { adminEnv, ADMIN_AUTH_FILE } from './src/admin/adminEnv';
import { ADMIN_LANG } from './src/admin/adminI18n';

/** الأدمن بيتست بالعربي (الافتراضي). ADMIN_LANG=en ← نفس التستات بالإنجليزي، وتقريرها في فولدر لوحده */
const SUFFIX = ADMIN_LANG === 'en' ? '-en' : '';

/**
 * KIWI – إعدادات Playwright للأدمن والربط بين الأدمن والبروفايدر.
 * ملف منفصل عن playwright.config.ts (onboarding + provider) عشان مايتغيّرش فيه أي حاجة.
 *
 * - admin-setup : بيدخل الأدمن مرة واحدة (ADMIN_EMAIL / ADMIN_PASSWORD من .env) ويحفظ السيشن في .auth/admin.json
 * - admin       : كل شاشات لوحة الأدمن (tests/admin)
 * - integration : الربط – اللي بيتعمل في الأدمن بيظهر في موقع البروفايدر؟ (tests/integration) – بحسابات بروفايدر جديدة
 *
 * التشغيل: npm run test:admin  /  npm run test:integration  /  npm run test:admin:headless
 */
const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: './tests',
  // staging بطيء (التقارير في الأدمن ممكن تاخد 30 ثانية)
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  // worker واحد: تستات الأدمن بتغيّر إعدادات مشتركة (الرسوم، الضريبة، الخطط) وبترجّعها – مينفعش تتداخل
  workers: 1,
  retries: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: `playwright-report-admin${SUFFIX}`, open: 'never' }],
    ['json', { outputFile: `test-results-admin${SUFFIX}/results.json` }],
    ['./src/utils/skipReasonReporter.ts'],
  ],
  outputDir: `test-results-admin${SUFFIX}`,
  use: {
    headless: process.env.HEADLESS === 'true',
    locale: ADMIN_LANG === 'ar' ? 'ar-EG' : 'en-US',
    timezoneId: 'Africa/Cairo',
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    // إذن الإشعارات مدّي من الأول عشان نافذة "Enable notifications" ماتظهرش وتقفل الضغط على الصفحة
    permissions: ['notifications'],
  },
  projects: [
    {
      name: 'admin-setup',
      testMatch: /admin\/auth\.setup\.ts/,
      use: { ...desktop, baseURL: adminEnv.baseURL },
    },
    {
      name: 'admin',
      testDir: './tests/admin',
      testIgnore: /auth\.setup\.ts/,
      dependencies: ['admin-setup'],
      use: { ...desktop, baseURL: adminEnv.baseURL, storageState: ADMIN_AUTH_FILE },
    },
    {
      name: 'integration',
      testDir: './tests/integration',
      dependencies: ['admin-setup'],
      // الربط بيقفل ويفتح الأدمن والبروفايدر في نفس التست (الـ fixture بيحدد الرابط لكل صفحة)
      retries: 0,
      use: { ...desktop },
    },
  ],
});
