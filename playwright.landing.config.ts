import { defineConfig, devices } from '@playwright/test';
import { landingEnv } from './src/landing/landingEnv';

/**
 * KIWI – إعدادات Playwright لصفحة اللاندنج (الصفحة الرئيسية staging-web.mykiwi.vip).
 * ملف لوحده زي playwright.admin.config.ts عشان مانغيّرش حاجة في onboarding / provider.
 *
 * - landing        : ديسكتوب Chrome – السكاشن، اللغات، اللينكات، فورم التواصل، التسجيل كبروفايدر من اللاندنج
 * - landing-mobile : موبايل أندرويد (Pixel 7) – التستات اللي عليها @mobile بس (المنيو، مفيش scroll بالعرض، لينكات Google Play)
 *
 * كل التستات من غير لوجين (زائر جديد) – storageState فاضي.
 * التشغيل: npm run test:landing  /  npm run test:landing:headless  /  npm run report:landing
 */
const desktop = { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: './tests/landing',
  timeout: 180_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: 2,
  retries: 1,
  reporter: [
    ['list'],
    ['html', { outputFolder: 'playwright-report-landing', open: 'never' }],
    ['json', { outputFile: 'test-results-landing/results.json' }],
    ['./src/utils/skipReasonReporter.ts'],
  ],
  outputDir: 'test-results-landing',
  use: {
    baseURL: landingEnv.baseURL,
    headless: process.env.HEADLESS === 'true',
    storageState: { cookies: [], origins: [] },
    timezoneId: 'Africa/Cairo',
    actionTimeout: 20_000,
    navigationTimeout: 60_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'landing',
      grepInvert: /@mobile/,
      use: { ...desktop, locale: 'ar-EG' },
    },
    {
      name: 'landing-mobile',
      grep: /@mobile/,
      use: { ...devices['Pixel 7'], locale: 'ar-EG' },
    },
  ],
});
