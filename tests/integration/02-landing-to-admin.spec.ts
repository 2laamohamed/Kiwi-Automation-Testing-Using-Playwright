// تستات الربط بين صفحة اللاندنج والأدمن:
//   1) رسالة "تواصل معنا" من اللاندنج بتوصل الأدمن (رسائل التواصل) بنفس البيانات، وبتظهر في جرس الإشعارات.
//   2) البروفايدر اللي اتسجّل من اللاندنج (npm run test:landing) بيظهر في الأدمن في "مقدمو الخدمة".
// الرسالة باسم "QA Auto Landing …" وإيميل example.com.
import * as fs from 'fs';
import { Browser, Page } from '@playwright/test';
import { test, expect, openAdminPage } from '../../src/admin/fixtures';
import { AdminList } from '../../src/admin/AdminPages';
import { LandingPage } from '../../src/landing/LandingPage';
import { landingEnv, LANDING_PROVIDER_FILE } from '../../src/landing/landingEnv';
import { withStableGoto } from '../../src/utils/stableGoto';
import { bi } from '../../src/admin/adminI18n';

const RUN = String(Date.now()).slice(-6);
const MSG = {
  name: `QA Auto Landing ${RUN}`,
  email: `qa.auto.landing.${RUN}@example.com`,
  role: 'business' as const,
  subject: 'Help with a booking',
  message: `QA Auto – landing → admin check ${RUN}, please ignore.`,
};

async function openLanding(browser: Browser): Promise<Page> {
  const ctx = await browser.newContext({
    baseURL: landingEnv.baseURL,
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
  });
  return withStableGoto(await ctx.newPage());
}

test.describe('Landing ↔ Admin', () => {
  test.describe.configure({ mode: 'serial' });

  // الرسالة اللي بتتبعت من اللاندنج بتظهر في الأدمن بنفس الاسم والإيميل والنوع والموضوع والنص
  test('a landing contact message reaches the admin with the same details', async ({ browser }) => {
    const p = await openLanding(browser);
    const landing = new LandingPage(p);
    await landing.open('en');
    await landing.scrollTo('contact');
    await landing.fillContact(MSG);
    await landing.contactSubmit.click();
    await expect(p.getByText(/We received your message/i).first()).toBeVisible({ timeout: 30_000 });
    await p.context().close();

    const admin = await openAdminPage(browser);
    const l = new AdminList(admin, 'contact-messages', '/dashboard/landing-page/contact-messages');
    await l.goto();
    await l.searchFor(MSG.name);
    const row = l.row(MSG.name).first();
    await expect(row).toBeVisible({ timeout: 60_000 });
    await expect(row).toContainText(MSG.email);
    await expect(row).toContainText(/Provider|Business|مقدم|صاحب/);
    await row.locator('[data-testid$="-view"]').click();
    const details = admin.getByTestId('contact-message-details-page');
    await expect(details).toBeVisible({ timeout: 45_000 });
    await expect(details).toContainText(MSG.name);
    await expect(details).toContainText(MSG.email);
    await expect(details).toContainText(MSG.message);
    await expect(details).toContainText(bi('Help with a booking', { exact: false }));
    await admin.context().close();
  });

  // الرسالة الجديدة بتظهر في جرس الإشعارات في الأدمن
  test('the new message shows in the admin notifications bell', async ({ browser }) => {
    const admin = await openAdminPage(browser);
    await admin.goto('/dashboard');
    await admin.getByTestId('notification-bell').click();
    const panel = admin
      .locator('[data-radix-popper-content-wrapper], [role="dialog"]')
      .filter({ has: admin.getByRole('tab') })
      .last();
    await expect(panel).toBeVisible();
    await expect(panel.getByText(MSG.name).first()).toBeVisible({ timeout: 30_000 });
    await admin.context().close();
  });

  // البروفايدر اللي اتسجّل من اللاندنج بيظهر في "مقدمو الخدمة" في الأدمن (البحث بالرقم)
  test('the provider who signed up from the landing page shows in admin Providers', async ({ browser }) => {
    test.skip(
      !fs.existsSync(LANDING_PROVIDER_FILE),
      'Run the landing tests first (npm run test:landing) – they sign up a provider from the landing page',
    );
    const who = JSON.parse(fs.readFileSync(LANDING_PROVIDER_FILE, 'utf8')) as { name: string; phone: string };
    const admin = await openAdminPage(browser);
    const l = new AdminList(admin, 'providers', '/dashboard/providers');
    await l.goto();
    await l.searchFor(who.phone);
    await expect(l.row(who.phone.slice(-6)).first()).toBeVisible({ timeout: 60_000 });
    await expect(l.rows.first()).toContainText(who.name);
    await admin.context().close();
  });
});
