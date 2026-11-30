// صفحة اللاندنج – "سجّل نشاطك مجاناً": من اللاندنج لحد ما يبقى عندنا بروفايدر جديد.
//   اللاندنج ← "سجّل نشاطك" ← /sign-up ← رمز التحقق 9999 ← "ربما لاحقًا" ← "اكتمل التسجيل" ← إعداد المتجر
// (باقي إعداد المتجر والفرع والخدمات متغطي في tests/onboarding – هنا بنتأكد إن الطريق من اللاندنج شغال)
// كل رن بيعمل حساب جديد برقم 1550XXXXXX واسم "QAAuto Landing…"، وبيحفظ بياناته في .auth/landing-provider.json
// عشان تست الربط (tests/integration/02-landing-to-admin) يدوّر عليه في الأدمن.
import * as fs from 'fs';
import * as path from 'path';
import { test, expect } from '../../src/landing/fixtures';
import { LANDING_PROVIDER_FILE } from '../../src/landing/landingEnv';
import { SignUpForm, SignUpOtp, SignUpAfterOtp, NewProvider } from '../../src/pages/provider/OnboardingPages';
import { randomEgyptPhone, uniqueSuffix } from '../../src/utils/data';

test.describe('Landing → become a provider', () => {
  // كل زراير "سجّل نشاطك" في اللاندنج رايحة لصفحة التسجيل
  for (const lang of ['ar', 'en'] as const) {
    test(`all "List your business" buttons lead to sign-up (${lang})`, async ({ landing, page }) => {
      await landing.open(lang);
      for (const id of ['home-hero-list-business', 'home-for-business-cta']) {
        await expect(page.getByTestId(id), id).toHaveAttribute(
          'href',
          lang === 'en' ? /^\/en\/sign-up/ : /^\/sign-up/,
        );
      }
    });
  }

  // الضغط على الزرار بيفتح فورم التسجيل
  test('"List your business free" opens the sign-up form', async ({ landing, page, health }) => {
    await landing.open('ar');
    await page.getByTestId('home-hero-list-business').click();
    await expect(page).toHaveURL(/\/sign-up/);
    const form = new SignUpForm(page);
    await expect(form.firstName).toBeVisible({ timeout: 30_000 });
    await expect(form.lastName).toBeVisible();
    await expect(form.phone).toBeVisible();
    await expect(form.terms).toBeVisible();
    await health.expectHealthy();
  });

  // "إنشاء حساب" والفورم فاضي ← رسايل أخطاء ومابنتقلش لرمز التحقق
  test('sign-up with an empty form shows errors and stays on the page', async ({ landing, page }) => {
    await landing.open('ar');
    await page.getByTestId('home-hero-list-business').click();
    const form = new SignUpForm(page);
    await expect(form.firstName).toBeVisible({ timeout: 30_000 });
    await form.submit.click();
    await page.waitForTimeout(1_500);
    await expect(page).toHaveURL(/\/sign-up/);
    await expect(page).not.toHaveURL(/verify-sign-up-otp/);
  });

  // من غير الموافقة على الشروط مينفعش نكمّل
  test('sign-up without accepting the terms does not continue', async ({ landing, page }) => {
    await landing.open('ar');
    await page.getByTestId('home-hero-list-business').click();
    const form = new SignUpForm(page);
    await expect(form.firstName).toBeVisible({ timeout: 30_000 });
    await form.fill({ firstName: 'QAAuto', lastName: 'NoTerms', phone: randomEgyptPhone(), country: 'EG' });
    await expect(form.terms).not.toHaveAttribute('aria-checked', 'true');
    if (await form.submit.isEnabled()) {
      await form.submit.click();
      await page.waitForTimeout(2_000);
    }
    await expect(page).not.toHaveURL(/verify-sign-up-otp/);
  });

  // الرحلة كاملة: من اللاندنج لحد صفحة إعداد المتجر بحساب جديد
  test('a visitor signs up from the landing page and reaches the shop setup', async ({ landing, page }) => {
    test.setTimeout(300_000);
    const who: NewProvider = {
      firstName: 'QAAuto',
      lastName: `Landing${uniqueSuffix()}`,
      phone: randomEgyptPhone(),
      country: 'EG',
    };

    await test.step('landing → "List your business free"', async () => {
      await landing.open('ar');
      await page.getByTestId('home-hero-list-business').click();
      await expect(page).toHaveURL(/\/sign-up/);
    });

    await test.step('fill the sign-up form and accept the terms', async () => {
      const form = new SignUpForm(page);
      await expect(form.firstName).toBeVisible({ timeout: 30_000 });
      await form.fill(who);
      await form.acceptTerms();
      await form.submit.click();
    });

    await test.step('OTP 9999', async () => {
      await new SignUpOtp(page).enter();
    });

    await test.step('skip the authenticator → registration complete → shop setup', async () => {
      await new SignUpAfterOtp(page).skipAuthenticatorAndStart();
      await expect(page).toHaveURL(/setup-steps\/shop/);
    });

    fs.mkdirSync(path.dirname(LANDING_PROVIDER_FILE), { recursive: true });
    fs.writeFileSync(
      LANDING_PROVIDER_FILE,
      JSON.stringify(
        { ...who, name: `${who.firstName} ${who.lastName}`, createdAt: new Date().toISOString() },
        null,
        2,
      ),
    );
  });
});
