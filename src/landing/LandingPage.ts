/**
 * Page object صفحة اللاندنج (الصفحة الرئيسية لكيوي): / بالعربي (RTL) و /en بالإنجليزي.
 * السكاشن ليها id ثابت: hero, about, who-its-for, how-it-works, for-providers, care-categories, faq, final-cta, contact
 * الزراير المهمة ليها data-testid: home-hero-list-business, home-hero-get-app, home-header-get-app,
 * home-header-list-business, home-for-business-cta, home-contact-submit ...
 * الصفحة فيها smooth scroll (Lenis)، فبعد أي ضغطة بتعمل scroll بنستنى السكشن يدخل الشاشة.
 */
import { Page, Locator, expect } from '@playwright/test';

export const SECTIONS = [
  'hero',
  'about',
  'who-its-for',
  'how-it-works',
  'for-providers',
  'care-categories',
  'faq',
  'final-cta',
  'contact',
] as const;
export type SectionId = (typeof SECTIONS)[number];

export type ContactMessage = {
  name: string;
  email: string;
  role: 'client' | 'business';
  /** نص الاختيار زي ما هو ظاهر (مثلاً "Something else") */
  subject?: string;
  message: string;
};

export class LandingPage {
  constructor(readonly page: Page) {}

  /** بيفتح الصفحة الرئيسية (ar = / ، en = /en) ويستنى الـ hero */
  async open(lang: 'ar' | 'en' = 'ar'): Promise<void> {
    await this.page.goto(lang === 'en' ? '/en' : '/');
    await expect(this.section('hero')).toBeVisible({ timeout: 45_000 });
  }

  section(id: SectionId): Locator {
    return this.page.locator(`section#${id}`);
  }

  get header(): Locator {
    return this.page.locator('header').first();
  }

  /** زرار اختيار اللغة في الهيدر (aria-label: "اختر اللغة" / "Select language") */
  get languageButton(): Locator {
    return this.header
      .getByRole('button', { name: /اختر اللغة|language/i })
      .filter({ visible: true })
      .first();
  }

  /** بيغيّر اللغة من الهيدر */
  async switchLanguage(to: 'English' | 'العربية'): Promise<void> {
    await this.languageButton.click();
    await this.page
      .locator(
        '[role="menu"] [role="menuitem"], [role="menu"] [role="menuitemradio"], [role="listbox"] [role="option"]',
      )
      .filter({ hasText: to })
      .first()
      .click();
  }

  /** لينكات المنيو اللي في الهيدر (بتعمل scroll للسكشن) */
  navButton(name: string | RegExp): Locator {
    return this.header.getByRole('button', { name }).filter({ visible: true }).first();
  }

  /** كل لينكات Google Play / App Store في الصفحة */
  get playLinks(): Locator {
    return this.page.locator('a[href*="play.google.com"]');
  }
  get appStoreLinks(): Locator {
    return this.page.locator('a[href*="apps.apple.com"]');
  }

  // ===== فورم "تواصل معنا" =====
  get contact(): Locator {
    return this.section('contact');
  }
  get contactName(): Locator {
    return this.page.locator('#home-contact-name');
  }
  get contactEmail(): Locator {
    return this.page.locator('#home-contact-email');
  }
  get contactSubject(): Locator {
    return this.page.locator('#home-contact-subject');
  }
  get contactMessage(): Locator {
    return this.page.locator('#home-contact-message');
  }
  get contactSubmit(): Locator {
    return this.page.getByTestId('home-contact-submit');
  }
  /** رسايل الخطأ تحت خانات الفورم */
  get contactErrors(): Locator {
    return this.contact.locator('[id$="-form-item-message"]').filter({ hasText: /\S/ });
  }
  /** اختيار "أنا…": عميل / صاحب نشاط */
  contactRole(role: 'client' | 'business'): Locator {
    return this.contact.getByRole('radio', {
      name: role === 'client' ? /Client|عميل/ : /Business owner|صاحب/,
    });
  }

  async fillContact(m: ContactMessage): Promise<void> {
    await this.contactName.fill(m.name);
    await this.contactEmail.fill(m.email);
    await this.contactRole(m.role).click();
    if (m.subject) {
      await this.contactSubject.click();
      await this.page.getByRole('option', { name: m.subject }).click();
    }
    await this.contactMessage.fill(m.message);
  }

  /** بيعمل scroll للسكشن (الصفحة فيها Lenis فـ scrollIntoView لوحده ساعات مايكفيش) */
  async scrollTo(id: SectionId): Promise<void> {
    const s = this.section(id);
    // Lenis ساعات بيرجّع الـ scroll – بنعيد المحاولة لحد ما السكشن يبان
    await expect(async () => {
      await s.scrollIntoViewIfNeeded();
      await s.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await expect(s).toBeInViewport({ ratio: 0.05, timeout: 3_000 });
    }).toPass({ timeout: 25_000 });
  }
}
