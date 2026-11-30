/**
 * Page objects لوحة الأدمن (staging-dashboard.mykiwi.vip) – مبنية على الـ data-testid اللي في الأدمن.
 * ملف منفصل تمامًا عن page objects البروفايدر (src/pages/provider).
 */
import { Page, Locator, expect } from '@playwright/test';
import { ADMIN_LANG, AdminLang, bi, biAny, statusFrom, L, DATA } from './adminI18n';

/**
 * لغة الأدمن: الأدمن بيحفظ اللغة في بروفايل يوزر الأدمن (السيرفر) وبيكتب فوق localStorage.i18nextLng.
 * admin-setup بيختار لغة الرن (ADMIN_LANG: en / ar) من زرار اللغة في الهيدر قبل التستات، وبيحفظ السيشن.
 * ملحوظة: يوزر الأدمن بيفضل على آخر لغة اتشغّل بيها الرن.
 */
export async function ensureAdminLanguage(page: Page, lang: AdminLang = ADMIN_LANG): Promise<void> {
  await page.goto('/dashboard');
  await expect(page.locator('header').first()).toBeVisible({ timeout: 45_000 });
  if ((await page.locator('html').getAttribute('lang')) === lang) {
    return;
  }
  await switchAdminLanguage(page, lang);
}

/** بيغيّر اللغة من زرار اللغة في الهيدر (الصفحة بتعمل reload) ويستنى html lang يتغيّر */
export async function switchAdminLanguage(page: Page, lang: AdminLang): Promise<void> {
  const label = lang === 'en' ? 'English' : 'العربية';
  const buttons = page.locator('header button[aria-haspopup="menu"]');
  // الهيدر بيحمّل بعد الصفحة بشوية – نستنى زراير المنيو تظهر الأول
  await expect(buttons.first()).toBeVisible({ timeout: 30_000 });
  const n = await buttons.count();
  for (let i = 0; i < n; i++) {
    await buttons.nth(i).click();
    const option = page.locator('[role="menu"][data-state="open"]').getByText(label, { exact: true });
    // المنيو بتفتح بأنيميشن – نديها 3 ثواني قبل ما نقول إن الزرار ده مش زرار اللغة
    await option.waitFor({ state: 'visible', timeout: 3_000 }).catch(() => undefined);
    if (await option.isVisible().catch(() => false)) {
      await option.click();
      await expect(page.locator('html')).toHaveAttribute('lang', lang, { timeout: 30_000 });
      if (lang === 'ar') {
        await expect(page.locator('html')).toHaveAttribute('dir', 'rtl', { timeout: 30_000 });
      } else {
        await expect(page.locator('html')).not.toHaveAttribute('dir', 'rtl', { timeout: 30_000 });
      }
      return;
    }
    await page.keyboard.press('Escape');
  }
  throw new Error(`Could not switch the admin dashboard to ${label} (language menu not found in the header)`);
}

/** صفحة الدخول /login */
export class AdminLogin {
  constructor(private page: Page) {}

  get email(): Locator {
    return this.page.locator('input[name="email"]');
  }
  get password(): Locator {
    return this.page.locator('input[name="password"]');
  }
  get submit(): Locator {
    return this.page.getByTestId('submit-button');
  }

  async goto(): Promise<void> {
    await this.page.goto('/login');
    await expect(this.email).toBeVisible({ timeout: 45_000 });
  }

  /** دخول بالإيميل والباسورد (من .env) */
  async login(email: string, password: string): Promise<void> {
    await this.goto();
    await this.email.fill(email);
    await this.password.fill(password);
    await this.submit.click();
  }
}

/**
 * أي شاشة جدول في الأدمن. كل الشاشات ماشية على نفس الـ testids:
 *   <key>-page ، <key>-search-input ، <key>-data-table ، تابات الحالة <key>-list-tab-<status> (+ "-count")
 *   (أو <key>-status-tab-<status> في المتاجر والكوبونات)، صفوف <row>-row-<id> ومنيو <row>-row-<id>-menu
 */
export class AdminList {
  constructor(
    protected page: Page,
    /** بادئة الـ testid للشاشة (مثلاً "business-categories") */
    readonly key: string,
    /** المسار (مثلاً "/dashboard/business-categories") */
    readonly path: string,
  ) {}

  async goto(): Promise<void> {
    await this.page.goto(this.path);
    // ساعات الأدمن على staging بيعلق على شاشة التحميل (اللوجو بس) أكتر من 45 ثانية –
    // بنستنى 30 ثانية، ولو لسه معلق بنعمل reload (لحد مرتين) بدل ما التست يقع
    for (let attempt = 1; ; attempt++) {
      try {
        await expect(this.root).toBeVisible({ timeout: 30_000 });
        break;
      } catch (e) {
        if (attempt >= 3) throw e;
        await this.page.reload({ waitUntil: 'domcontentloaded', timeout: 40_000 }).catch(() => undefined);
      }
    }
    // نستنى الجدول يحمّل (صفوف أو "مفيش نتايج") – من غير كده rows.count() بيرجع 0 والتست يعمل skip غلط
    await this.waitForRows().catch(() => undefined);
  }

  /**
   * بيستنى الجدول يخلص تحميل: يا إما فيه صفوف داتا، يا إما صف "مفيش نتايج" ومفيش skeleton.
   * (الجدول بيحمّل بعد الصفحة بثواني على staging)
   */
  async waitForRows(timeout = 30_000): Promise<void> {
    await expect(async () => {
      const loadingNow = await this.page.locator('[data-testid$="-skeleton"]').count();
      // لما مفيش داتا خالص بعض الشاشات (الاستردادات / مشاكل الدفع) مابتعرضش جدول أصلاً – "لم يتم العثور على نتائج"
      if (
        (await this.table.count()) === 0 &&
        loadingNow === 0 &&
        (await this.root.isVisible().catch(() => false))
      ) {
        return;
      }
      const rows = await this.rows.count();
      const empty = await this.table.locator('tbody tr:not([data-testid])').filter({ hasText: /\S/ }).count();
      const loading = await this.page
        .locator('[data-testid$="-skeleton"], tbody [class*="skeleton"]')
        .count();
      expect(rows > 0 || (empty > 0 && loading === 0), 'table finished loading').toBe(true);
    }).toPass({ timeout });
  }

  get root(): Locator {
    return this.page.getByTestId(`${this.key}-page`);
  }
  get search(): Locator {
    return this.page.getByTestId(`${this.key}-search-input`);
  }
  get table(): Locator {
    return this.page.getByTestId(`${this.key}-data-table`);
  }
  /** صفوف الداتا (من غير الهيدر وصف "مفيش نتايج") */
  get rows(): Locator {
    return this.table.locator('tbody tr[data-testid]');
  }
  get exportCsv(): Locator {
    return this.page.getByTestId('data-table-export-csv');
  }
  get filters(): Locator {
    return this.page.getByTestId('data-table-filters-trigger');
  }

  /** تاب حالة (all / active / pending ...) */
  tab(status: string): Locator {
    return this.page
      .getByTestId(`${this.key}-list-tab-${status}`)
      .or(this.page.getByTestId(`${this.key}-status-tab-${status}`))
      .or(this.page.getByTestId(`${this.key}-tab-${status}`))
      .first();
  }

  /** الرقم اللي على تاب الحالة (بيستنى الـ skeleton يخلص) */
  async tabCount(status: string): Promise<number> {
    const count = this.page
      .getByTestId(`${this.key}-list-tab-${status}-count`)
      .or(this.page.getByTestId(`${this.key}-status-tab-${status}-count`))
      .or(this.page.getByTestId(`${this.key}-status-count-${status}`))
      .or(this.page.getByTestId(`${this.key}-tab-${status}-count`))
      .first();
    await expect(count).toBeVisible({ timeout: 30_000 });
    await expect(count).toHaveText(/\d/, { timeout: 30_000 });
    return Number((await count.innerText()).replace(/\D/g, '')) || 0;
  }

  /** كل التابات اللي في الشاشة (أسامي الحالات) */
  async tabStatuses(): Promise<string[]> {
    const ids = await this.page
      .locator(
        `[data-testid^="${this.key}-list-tab-"]:not([data-testid$="-count"]):not([data-testid$="-skeleton"]), ` +
          `[data-testid^="${this.key}-status-tab-"]:not([data-testid$="-count"]):not([data-testid$="-skeleton"])`,
      )
      .evaluateAll((els) => els.map((e) => e.getAttribute('data-testid') ?? ''));
    return ids.map((id) => id.replace(/^.*-(list|status)-tab-/, ''));
  }

  /** بحث في الجدول ويستنى النتيجة */
  async searchFor(text: string): Promise<void> {
    await this.search.fill(text);
    await this.page.waitForTimeout(1_500);
    await this.page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
    await this.waitForRows().catch(() => undefined);
  }

  /** الصف اللي فيه النص ده */
  row(text: string | RegExp): Locator {
    return this.rows.filter({ hasText: text });
  }

  /** منيو "Open menu" بتاع صف */
  rowMenu(row: Locator): Locator {
    // بعض الشاشات (الفروع / فريق العمل / الأدوار) زرار المنيو مالوش testid ← بنرجع لـ aria-haspopup="menu"
    return row
      .locator('[data-testid$="-menu"], [data-testid*="-actions"]')
      .or(row.locator('button[aria-haspopup="menu"]'))
      .first();
  }

  /** بيفتح منيو الصف ويدوس على اختيار فيه (View / Edit / Delete ...) */
  async rowAction(row: Locator, action: string | RegExp): Promise<void> {
    await this.rowMenu(row).click();
    await this.page.getByRole('menuitem', { name: action }).first().click();
  }

  /** سويتش الحالة (Active / Inactive) في الصف */
  statusSwitch(row: Locator): Locator {
    return row.locator('[data-testid^="status-toggle-switch-"], [role="switch"]').first();
  }
}

/** كل شاشات الجداول: الاسم ← بادئة الـ testid + المسار */
export const ADMIN_LISTS = {
  activityLog: { key: 'activity-log', path: '/dashboard/activity-log' },
  stores: { key: 'stores', path: '/dashboard/stores' },
  branches: { key: 'branches', path: '/dashboard/branches' },
  scrapedStores: { key: 'scraping-runs', path: '/dashboard/scraped-stores' },
  orders: { key: 'orders', path: '/dashboard/orders' },
  appointments: { key: 'appointments', path: '/dashboard/appointments' },
  reviews: { key: 'reviews', path: '/dashboard/reviews' },
  complaints: { key: 'complaints', path: '/dashboard/complaints' },
  helpSupport: { key: 'help-support', path: '/dashboard/help-support' },
  transactions: { key: 'transactions', path: '/dashboard/transactions' },
  refunds: { key: 'refunds', path: '/dashboard/refunds' },
  wallets: { key: 'wallets', path: '/dashboard/wallets' },
  paymentIssues: { key: 'payment-issues', path: '/dashboard/payment-issues' },
  withdrawals: { key: 'withdrawals', path: '/dashboard/withdrawals' },
  businessCategories: { key: 'business-categories', path: '/dashboard/business-categories' },
  serviceCategories: { key: 'service-categories', path: '/dashboard/service-categories' },
  productCategories: { key: 'product-categories', path: '/dashboard/product-categories' },
  equipmentCategories: { key: 'equipment-categories', path: '/dashboard/equipment-categories' },
  experienceLevels: { key: 'experience-levels', path: '/dashboard/experience-levels' },
  audiences: { key: 'audiences', path: '/dashboard/audiences' },
  campaigns: { key: 'campaign-notifications', path: '/dashboard/campaign-notifications' },
  banners: { key: 'banners', path: '/dashboard/banners' },
  coupons: { key: 'coupons', path: '/dashboard/coupons' },
  countries: { key: 'countries', path: '/dashboard/countries' },
  planSubscriptions: { key: 'plan-subscriptions', path: '/dashboard/plan-subscriptions' },
  equipmentItems: { key: 'equipment-items', path: '/dashboard/equipment-items' },
  services: { key: 'services', path: '/dashboard/services' },
  products: { key: 'products', path: '/dashboard/products' },
  customers: { key: 'users', path: '/dashboard/customers' },
  workers: { key: 'workers', path: '/dashboard/workers' },
  providers: { key: 'providers', path: '/dashboard/providers' },
} as const;
export type AdminListName = keyof typeof ADMIN_LISTS;

/** نافذة النجاح اللي بتظهر بعد أي حفظ / حذف / تفعيل ("... successfully" + زرار "Back to List") */
/** أي نافذة (dialog أو alertdialog) */
export function anyDialog(page: Page): Locator {
  return page.getByRole('dialog').or(page.getByRole('alertdialog'));
}

/**
 * بعد "حفظ": الأدمن قديمًا كان بيطلع نافذة نجاح فيها "Back to List"، ودلوقتي (من 29-11) الفورم بيقفل على طول.
 * بنستنى واحدة من الاتنين: نافذة النجاح (ونقفلها) أو إن نافذة الفورم تختفي.
 * لو الفورم فضل مفتوح (validation / خطأ من السيرفر) التست بيقع هنا.
 */
export async function finishSave(page: Page, formDialog: Locator, timeout = 30_000): Promise<void> {
  const success = anyDialog(page).filter({ has: page.getByRole('button', { name: bi('Back to List') }) });
  await expect(async () => {
    const ok = await success.isVisible().catch(() => false);
    const formOpen = await formDialog.isVisible().catch(() => false);
    expect(ok || !formOpen, 'the form closed or a success dialog appeared').toBe(true);
  }).toPass({ timeout });
  if (await success.isVisible().catch(() => false)) {
    await closeSuccessDialog(page, 5_000).catch(() => undefined);
  }
}

export async function closeSuccessDialog(page: Page, timeout = 15_000): Promise<string> {
  const ok = anyDialog(page).filter({ has: page.getByRole('button', { name: bi('Back to List') }) });
  await expect(ok).toBeVisible({ timeout });
  const text = (await ok.innerText()).replace(/\s+/g, ' ');
  await ok.getByRole('button', { name: bi('Back to List') }).click();
  await expect(ok).toBeHidden();
  return text;
}

/** بيانات تصنيف جديد */
export type CatalogItem = {
  ar: string;
  en: string;
  /** الأنشطة التجارية اللي التصنيف تابع ليها (للخدمات / المنتجات / المعدات) */
  businessCategories?: string[];
};

/**
 * شاشات الكتالوج: Business / Service / Product / Equipment categories و Experience levels.
 * كلها نفس الشكل: "Create …" ← نافذة (Title Arabic / English [+ Business categories]) ← Save ← نافذة نجاح.
 * منيو الصف: <row>-row-<id>-view / -edit / -delete (وفي التراش -restore)،
 * سويتش الحالة status-toggle-switch-<id> ← تأكيد status-toggle-confirm-<id> ← نجاح status-toggle-success-close-<id>.
 * الحذف بيودّي التصنيف للـ Trash (مفيش حذف نهائي من الأدمن) – الـ Trash فيه Restore بس.
 */
export class CatalogAdmin extends AdminList {
  constructor(
    page: Page,
    key: string,
    path: string,
    /** بادئة الصف (مثلاً "business-category") */
    readonly rowKey: string,
    /** نص زرار الإضافة */
    readonly createLabel: RegExp = biAny('Create Category', 'Create Experience Level'),
  ) {
    super(page, key, path);
  }

  get dialog(): Locator {
    return this.page.getByRole('dialog').filter({ has: this.page.locator('input[name="title_en"]') });
  }

  rowById(id: number): Locator {
    return this.page.getByTestId(`${this.rowKey}-row-${id}`);
  }

  /** بيفتح نافذة الإضافة */
  async openCreate(): Promise<void> {
    await this.page.getByRole('button', { name: this.createLabel }).click();
    await expect(this.dialog).toBeVisible();
  }

  /** بيختار الأنشطة التجارية من القايمة (Select business categories...) */
  async pickBusinessCategories(names: string[]): Promise<void> {
    await this.dialog
      .getByRole('button', { name: bi('Select business categories', { contains: true }) })
      .click();
    for (const n of names) {
      await this.page.getByRole('option', { name: n, exact: true }).first().click();
    }
    await this.page.keyboard.press('Escape');
  }

  /** بيملا النافذة ويحفظ ويقفل نافذة النجاح */
  async fillAndSave(item: Partial<CatalogItem>): Promise<void> {
    if (item.ar !== undefined) {
      await this.dialog.locator('input[name="title_ar"]').fill(item.ar);
    }
    if (item.en !== undefined) {
      await this.dialog.locator('input[name="title_en"]').fill(item.en);
    }
    if (item.businessCategories?.length) {
      await this.pickBusinessCategories(item.businessCategories);
    }
    await this.dialog.getByRole('button', { name: biAny('Save', 'Update') }).click();
    await finishSave(this.page, this.dialog);
  }

  /** إضافة تصنيف ويرجّع الـ id بتاعه (من الـ testid بتاع الصف) */
  async create(item: CatalogItem): Promise<number> {
    await this.openCreate();
    await this.fillAndSave(item);
    // الجدول بيعرض الاسم بلغة الواجهة (عربي في الأدمن العربي)
    return this.idOf(L(item.en, item.ar));
  }

  /** بيدوّر بالاسم ويرجّع الـ id */
  async idOf(name: string): Promise<number> {
    await this.searchFor(name);
    const row = this.row(name).first();
    await expect(row).toBeVisible({ timeout: 30_000 });
    const tid = (await row.getAttribute('data-testid')) ?? '';
    return Number(tid.match(/-row-(\d+)$/)?.[1]);
  }

  /** بيفتح منيو الصف ويدوس على اختيار (view / edit / delete / restore) */
  async menu(id: number, action: 'view' | 'edit' | 'delete' | 'restore'): Promise<void> {
    await this.page.getByTestId(`${this.rowKey}-row-${id}-menu`).click();
    await this.page.getByTestId(`${this.rowKey}-row-${id}-${action}`).click();
  }

  async edit(id: number, item: Partial<CatalogItem>): Promise<void> {
    await this.menu(id, 'edit');
    await expect(this.dialog).toBeVisible();
    await this.fillAndSave(item);
  }

  /** تفعيل / إيقاف من السويتش (مع التأكيد ونافذة النجاح) */
  async toggle(id: number): Promise<void> {
    await this.page.getByTestId(`status-toggle-switch-${id}`).click();
    const confirm = this.page.getByTestId(`status-toggle-confirm-${id}`);
    await confirm.click();
    // نافذة النجاح ممكن تظهر أو لأ (الأدمن شال نوافذ النجاح من بعض الشاشات) – لو ظهرت بنقفلها
    const ok = this.page.getByTestId(`status-toggle-success-close-${id}`);
    await expect(ok.or(confirm))
      .toBeVisible({ timeout: 2_000 })
      .catch(() => undefined);
    await ok.click({ timeout: 8_000 }).catch(() => undefined);
    await expect(confirm).toBeHidden({ timeout: 20_000 });
  }

  /** حذف (بيروح الـ Trash) */
  async remove(id: number): Promise<void> {
    await this.menu(id, 'delete');
    const confirm = anyDialog(this.page).filter({
      hasText: bi('Are you sure you want to delete', { contains: true }),
    });
    await expect(confirm).toBeVisible();
    await confirm.getByRole('button', { name: bi('Delete') }).click();
    await expect(confirm).toBeHidden({ timeout: 30_000 });
    // بعض الشاشات بتطلع نافذة نجاح بعد الحذف
    await closeSuccessDialog(this.page, 5_000).catch(() => undefined);
  }

  /** استرجاع من الـ Trash */
  async restore(id: number): Promise<void> {
    await this.menu(id, 'restore');
    const confirm = anyDialog(this.page).filter({
      has: this.page.getByRole('button', { name: bi('Restore') }),
    });
    await confirm.getByRole('button', { name: bi('Restore') }).click();
    await expect(confirm).toBeHidden({ timeout: 30_000 });
    await closeSuccessDialog(this.page, 5_000).catch(() => undefined);
  }

  /** حالة الصف كنص (Active / Inactive / Trashed) */
  async statusOf(id: number): Promise<string> {
    const t = await this.rowById(id).innerText();
    // بيرجّع الحالة بالإنجليزي في اللغتين (عربي: نشط / غير نشط / محذوف)
    return statusFrom(t, ['Active', 'Inactive', 'Trashed']);
  }

  /**
   * تنضيف: أي داتا لسه موجودة باسم يبدأ بـ "QA Auto" بتتحذف (بتروح الـ Trash).
   * بنستخدمها في afterAll عشان لو تست وقع في النص مايسيبش داتا.
   */
  async cleanupQa(prefixes = ['QA Auto', 'تصنيف تجريبي']): Promise<void> {
    await this.goto();
    await this.tab('all').click();
    for (const prefix of prefixes) {
      await this.searchFor(prefix);
      for (let i = 0; i < 20; i++) {
        const row = this.rows.filter({ hasText: prefix }).first();
        if (!(await row.isVisible().catch(() => false))) {
          break;
        }
        const id = Number(((await row.getAttribute('data-testid')) ?? '').match(/-row-(\d+)$/)?.[1]);
        await this.remove(id);
        await this.page.waitForTimeout(1_500);
      }
    }
  }
}

/** شاشات الكتالوج: اسم ← (testid الشاشة، المسار، بادئة الصف، الأنشطة التجارية مطلوبة؟) */
export const CATALOGS = {
  businessCategories: {
    key: 'business-categories',
    path: '/dashboard/business-categories',
    row: 'business-category',
    needsBusiness: false,
  },
  serviceCategories: {
    key: 'service-categories',
    path: '/dashboard/service-categories',
    row: 'service-category',
    needsBusiness: true,
  },
  productCategories: {
    key: 'product-categories',
    path: '/dashboard/product-categories',
    row: 'product-category',
    needsBusiness: true,
  },
  equipmentCategories: {
    key: 'equipment-categories',
    path: '/dashboard/equipment-categories',
    row: 'equipment-category',
    needsBusiness: true,
  },
  experienceLevels: {
    key: 'experience-levels',
    path: '/dashboard/experience-levels',
    row: 'experience-level',
    needsBusiness: false,
  },
} as const;
export type CatalogName = keyof typeof CATALOGS;

export function catalog(page: Page, name: CatalogName): CatalogAdmin {
  const c = CATALOGS[name];
  return new CatalogAdmin(page, c.key, c.path, c.row);
}

/** بيانات خطة جديدة */
export type PlanData = {
  en: string;
  ar: string;
  monthly: string;
  yearly: string;
  branches: string;
  workers: string;
};

/**
 * صفحة الخطط /dashboard/plans
 * - "Create New Plan" ← الاسم إنجليزي/عربي ← تفعيل دولة (مصر) ← السعر الشهري والسنوي ← Save
 * - الحدود (الفروع / العمال) بتتعدّل من تاب "Features Matrix" ← "Edit Matrix" ← "Save Matrix"
 * - كروت الخطط plan-card-<id> فيها Edit (plan-edit-<id>) و Delete (plan-delete-<id>)
 * ملاحظة: بعد الحفظ القايمة مش بتتحدّث لوحدها، فبنعمل reload قبل ما ندوّر على الكارت.
 */
export class PlansAdmin {
  constructor(private page: Page) {}

  async goto(): Promise<void> {
    await this.page.goto('/dashboard/plans');
    await expect(this.page.getByTestId('plans-page')).toBeVisible({ timeout: 45_000 });
    await expect(this.cards.first()).toBeVisible({ timeout: 30_000 });
  }

  get cards(): Locator {
    return this.page.locator('[data-testid^="plan-card-"]');
  }
  card(name: string | RegExp): Locator {
    return this.cards.filter({ hasText: name });
  }
  get dialog(): Locator {
    return this.page.getByRole('dialog').filter({ has: this.page.getByTestId('plan-form-title-en') });
  }

  async openCreate(): Promise<void> {
    await this.page.getByTestId('plans-create-new-link').click();
    await expect(this.dialog).toBeVisible();
  }

  /** بيفعّل دولة في الفورم (مصر) */
  async enableCountry(country: string): Promise<void> {
    // أقرب div فيه اسم الدولة (الـ checkbox جنب الـ label)
    const wrap = this.dialog
      .locator('div')
      .filter({
        has: this.page.locator('label', { hasText: new RegExp(`^\\s*${country}[\\u200e\\u200f]?\\s*$`) }),
      })
      .last();
    await wrap.getByRole('checkbox').first().click();
    await expect(this.dialog.locator('input[name$=".monthly"]').first()).toBeVisible();
  }

  /** بيعمل خطة جديدة بسعر شهري وسنوي في دولة واحدة، ويرجّع الـ id بتاعها */
  async create(p: PlanData, country = L(DATA.egypt.en, DATA.egypt.ar)): Promise<number> {
    await this.openCreate();
    await this.dialog.getByTestId('plan-form-title-en').fill(p.en);
    await this.dialog.getByTestId('plan-form-title-ar').fill(p.ar);
    await this.enableCountry(country);
    await this.dialog.locator('input[name$=".monthly"]').first().fill(p.monthly);
    await this.dialog.locator('input[name$=".yearly"]').first().fill(p.yearly);
    await this.dialog.getByTestId('plan-form-create-submit').click();
    // الفورم بيتصفّر بعد الحفظ (ومش بيتقفل لوحده) – بنقفله ونعمل reload
    await expect(this.dialog.getByTestId('plan-form-title-en')).toHaveValue('', { timeout: 30_000 });
    await this.dialog.getByTestId('plan-form-create-cancel').click();
    await this.page.reload();
    await expect(this.card(p.en)).toBeVisible({ timeout: 30_000 });
    const id = Number(((await this.card(p.en).getAttribute('data-testid')) ?? '').replace(/\D/g, ''));
    await this.setLimits(id, p.branches, p.workers);
    return id;
  }

  /** تاب "Features Matrix" ← "Edit Matrix" ← حدود الفروع والعمال ← "Save Matrix" */
  async setLimits(id: number, branches: string, workers: string): Promise<void> {
    await this.page.getByTestId('plans-view-tab-features').click();
    await this.page.getByTestId('plans-matrix-edit').click();
    const b = this.page.getByTestId(`plans-matrix-limit-number_of_branches-${id}`);
    const w = this.page.getByTestId(`plans-matrix-limit-number_of_providers-${id}`);
    await b.locator('xpath=self::input | .//input').first().fill(branches);
    await w.locator('xpath=self::input | .//input').first().fill(workers);
    await this.page.getByTestId('plans-matrix-save').click();
    await closeSuccessDialog(this.page, 15_000).catch(() => undefined);
    await this.page.getByTestId('plans-view-tab-plans').click();
    await expect(this.page.getByTestId(`plan-card-${id}`)).toContainText(`${branches} Branches`, {
      timeout: 30_000,
    });
  }

  /** حذف الخطة (تأكيد ← "Plan Deleted") */
  async remove(id: number): Promise<void> {
    await this.page.getByTestId(`plan-delete-${id}`).click();
    await this.page.getByTestId('plan-delete-confirm').click();
    await closeSuccessDialog(this.page, 10_000).catch(() => undefined);
    await expect(this.page.getByTestId(`plan-card-${id}`)).toHaveCount(0, { timeout: 30_000 });
  }

  /** تنضيف: أي خطة اسمها فيه "QA Auto" بتتمسح */
  async cleanupQa(prefix = 'QA Auto'): Promise<void> {
    await this.goto();
    for (let i = 0; i < 10; i++) {
      const c = this.card(prefix).first();
      if (!(await c.isVisible().catch(() => false))) {
        return;
      }
      const id = Number(((await c.getAttribute('data-testid')) ?? '').replace(/\D/g, ''));
      await this.remove(id);
    }
  }
}

/**
 * صفحات الرسوم والضريبة: /dashboard/settings/vat-fee ، order-service-fee ، appointment-service-fee
 * جدول لكل دولة (القيمة % + الحالة + Edit) ← نافذة Value + Activation Date ← "Save Changes".
 * القيم الحالية على staging صفر عن قصد – التستات بتغيّرها وترجّعها صفر في الآخر.
 * ملاحظة: الجدول مش بيتحدّث بعد الحفظ لحد reload، فبنعمل reload قبل ما نقرا القيمة.
 */
export const FEE_PAGES = {
  vat: { path: '/dashboard/settings/vat-fee', table: 'fee-settings-data-table-vat' },
  order: { path: '/dashboard/settings/order-service-fee', table: 'fee-settings-data-table-order' },
  appointment: {
    path: '/dashboard/settings/appointment-service-fee',
    table: 'fee-settings-data-table-appointment',
  },
} as const;
export type FeeKind = keyof typeof FEE_PAGES;

export class FeeSettings {
  constructor(
    private page: Page,
    readonly kind: FeeKind,
  ) {}

  get table(): Locator {
    return this.page.getByTestId(FEE_PAGES[this.kind].table);
  }
  /** صف الدولة – country نص أو RegExp (مثلاً both(DATA.egypt) ← /Egypt|مصر/) */
  row(country: string | RegExp): Locator {
    return this.table.locator('tbody tr').filter({ hasText: country });
  }

  async goto(): Promise<void> {
    await this.page.goto(FEE_PAGES[this.kind].path);
    await expect(this.table.locator('tbody tr').first()).toBeVisible({ timeout: 45_000 });
  }

  /** القيمة الحالية لدولة (الرقم اللي قبل %) */
  async value(country: string | RegExp): Promise<number> {
    // الضريبة بتظهر "5%"، والرسوم بتظهر "0.00" – بناخد أول رقم بعد اسم الدولة
    const t = (await this.row(country).innerText()).replace(country, '');
    return Number(t.match(/(-?\d+(?:\.\d+)?)/)?.[1] ?? NaN);
  }

  /** بيغيّر القيمة ويحفظ، وبعدين reload عشان الجدول يتحدّث */
  async set(country: string | RegExp, value: string): Promise<void> {
    await this.row(country)
      .getByRole('button', { name: bi('Edit') })
      .click();
    const d = this.page.getByRole('dialog').filter({ has: this.page.getByTestId('fee-settings-edit-value') });
    await expect(d).toBeVisible();
    await d.getByTestId('fee-settings-edit-value').fill(value);
    await d.getByTestId('fee-settings-edit-submit').click();
    await expect(d).toBeHidden({ timeout: 30_000 });
    await closeSuccessDialog(this.page, 5_000).catch(() => undefined);
    await this.goto();
  }
}

/** بيانات عملية سحب (scraping) جديدة – بالمدينة */
export type ScrapeRun = {
  /** كلمة البحث اللي بتتبعت لجوجل ماب (مثلًا salon) */
  query: string;
  /** نوع النشاط زي ما هو مكتوب في الأدمن (مثلًا Beauty Salon) */
  category: string;
  /** المدينة (مثلًا Riyadh) */
  city: string;
  /** أقصى عدد نتايج */
  limit: number;
};

/**
 * Scraped Stores (/dashboard/scraped-stores):
 *  القايمة: scraping-runs-* ، الصف scraping-run-row-<id> ، المنيو -menu ← -details
 *  نافذة "Start New Scraping": scrape-run-* ← "Review Changes" ← معاينة scrape-run-preview-* ← "Start Scraping"
 *  صفحة التفاصيل /dashboard/scraped-stores/<id>: ملخص (Stores Found / Approved / Rejected) وجدول النتايج
 *    scraping-run-result-row-<n> فيه checkbox، وأزرار Approve / Reject (All أو Selected) ← تأكيد review-confirm
 */
export class ScrapingAdmin {
  constructor(private page: Page) {}

  get table(): Locator {
    return this.page.getByTestId('scraping-runs-data-table');
  }
  get dialog(): Locator {
    return this.page.getByRole('dialog').filter({ has: this.page.getByTestId(/^scrape-run-/) });
  }
  row(id: number): Locator {
    return this.page.getByTestId(`scraping-run-row-${id}`);
  }

  async goto(): Promise<void> {
    await this.page.goto('/dashboard/scraped-stores');
    await expect(this.page.getByTestId('scraping-runs-page')).toBeVisible({ timeout: 45_000 });
    await expect(this.page.getByTestId('scraping-runs-status-count-all')).toBeVisible({ timeout: 30_000 });
  }

  /** أرقام كل العمليات الظاهرة في الجدول */
  async runIds(): Promise<number[]> {
    const ids = await this.table.locator('[data-testid^="scraping-run-row-"]').evaluateAll((els) =>
      els
        .map((e) => e.getAttribute('data-testid') || '')
        .map((t) => /^scraping-run-row-(\d+)$/.exec(t)?.[1])
        .filter(Boolean)
        .map(Number),
    );
    return ids;
  }

  async openCreate(): Promise<Locator> {
    await this.page.getByTestId('scraping-runs-open-create-dialog').click();
    await expect(this.dialog).toBeVisible();
    return this.dialog;
  }

  /** بيختار اختيار من قايمة فيها بحث (Category / City) */
  private async pick(name: 'category' | 'city', value: string): Promise<void> {
    const d = this.dialog;
    await d.getByTestId(`scrape-run-${name}-command`).click();
    const search = this.page.getByTestId(`scrape-run-${name}-command-search`);
    await expect(search).toBeVisible();
    await search.fill(value);
    await this.page.getByRole('option', { name: value, exact: true }).click();
    // لو القايمة لسه مفتوحة بنقفلها بضغطة على عنوان النافذة (Escape بيقفل النافذة كلها)
    if (await search.isVisible().catch(() => false)) {
      await d.getByText(bi('Start New Scraping')).first().click();
    }
    await expect(d.getByTestId(`scrape-run-${name}-command`)).toContainText(value);
  }

  /** بيملا الفورم ويروح للمعاينة (من غير ما يبدأ السحب) */
  async fillAndReview(run: ScrapeRun): Promise<Locator> {
    const d = await this.openCreate();
    await d.getByTestId('scrape-run-search-name-input').fill(run.query);
    await this.pick('category', run.category);
    await d.getByTestId('scrape-run-result-limit-input').fill(String(run.limit));
    await d.getByTestId('scrape-run-area-type-city').click();
    await this.pick('city', run.city);
    await d.getByTestId('scrape-run-submit').click();
    await expect(d.getByTestId('scrape-run-preview-start')).toBeVisible();
    return d;
  }

  /**
   * بيبدأ السحب من المعاينة ويرجّع رقم العملية الجديدة.
   * الرقم بيتاخد من رد الـ API، ولو مش موجود: أكبر رقم في الجدول بعد الـ reload.
   */
  async start(before: number[]): Promise<number> {
    const d = this.dialog;
    const resp = this.page
      .waitForResponse((r) => /\/scraping-runs\/?(\?.*)?$/.test(r.url()) && r.request().method() === 'POST', {
        timeout: 60_000,
      })
      .catch(() => undefined);
    await d.getByTestId('scrape-run-preview-start').click();
    const r = await resp;
    expect(r?.status() ?? 200, 'start scraping API').toBeLessThan(400);
    let id = 0;
    try {
      const j = await r?.json();
      id = Number(j?.data?.id ?? j?.id ?? 0);
    } catch {
      /* ignore */
    }
    // الفورم أحيانًا بيفضل مفتوح بعد البدء (A9) – بنقفله
    if (await d.isVisible().catch(() => false)) {
      await d
        .getByTestId('scrape-run-cancel')
        .click()
        .catch(() => undefined);
    }
    await this.goto();
    if (!id) {
      await expect
        .poll(async () => (await this.runIds()).filter((x) => !before.includes(x)).length, {
          timeout: 30_000,
        })
        .toBeGreaterThan(0);
      id = Math.max(...(await this.runIds()).filter((x) => !before.includes(x)));
    }
    await expect(this.row(id)).toBeVisible({ timeout: 30_000 });
    return id;
  }

  /** بيستنى لحد ما العملية تخلص (Completed أو Failed) ويرجّع الحالة */
  async waitFinished(id: number, timeout = 240_000): Promise<string> {
    let status = '';
    await expect
      .poll(
        async () => {
          await this.goto();
          const t = await this.row(id).innerText();
          status = statusFrom(t, ['Completed', 'Failed', 'Running', 'Pending']);
          return status;
        },
        { timeout, intervals: [10_000, 15_000, 20_000] },
      )
      .toMatch(/Completed|Failed/);
    return status;
  }

  // ---------- صفحة التفاصيل ----------

  async openDetails(id: number): Promise<void> {
    await this.page.goto(`/dashboard/scraped-stores/${id}`);
    await expect(this.page.getByTestId('scraping-run-details-page')).toBeVisible({ timeout: 45_000 });
    await expect(this.page.getByTestId('scraping-run-results-data-table')).toBeVisible({ timeout: 30_000 });
  }

  /** رقم من الملخص: Stores Found / Stores Approved / Stores Rejected */
  async summary(label: 'Stores Found' | 'Stores Approved' | 'Stores Rejected'): Promise<number> {
    const v = this.page
      .locator('span')
      .filter({ hasText: bi(label) })
      .first()
      .locator('xpath=following-sibling::span[1]');
    return Number((await v.innerText()).trim());
  }

  get resultRows(): Locator {
    return this.page.locator('[data-testid^="scraping-run-result-row-"]');
  }
  resultRow(n: number): Locator {
    return this.page.getByTestId(`scraping-run-result-row-${n}`);
  }
  /** حالة المراجعة للنتيجة (Pending / Approved / Rejected) */
  async reviewStatus(row: Locator): Promise<string> {
    return statusFrom(await row.innerText(), ['Pending', 'Approved', 'Rejected']);
  }

  /** بيختار نتيجة (checkbox الصف) */
  async select(row: Locator): Promise<void> {
    const box = row.getByRole('checkbox');
    await box.click();
    await expect(box).toHaveAttribute('aria-checked', 'true');
  }

  /**
   * Approve للنتايج المختارة: نافذة "Approve scraping results?" ← Approve.
   * تحذير الأدمن: "Approved stores will enter the system for onboarding".
   */
  async approveSelected(): Promise<string> {
    await this.page.getByTestId('scraping-run-results-approve-selected').click();
    const confirm = anyDialog(this.page).filter({
      has: this.page.getByTestId('scraping-run-results-review-confirm'),
    });
    await expect(confirm).toBeVisible();
    const text = (await confirm.innerText()).replace(/\s+/g, ' ');
    await confirm.getByTestId('scraping-run-results-review-confirm').click();
    await expect(confirm).toBeHidden({ timeout: 30_000 });
    await closeSuccessDialog(this.page, 5_000).catch(() => undefined);
    return text;
  }

  /** نافذة "Reject selected results" (السبب إجباري) */
  get rejectDialog(): Locator {
    return this.page.getByTestId('scraping-run-results-reject-dialog');
  }
  async openReject(): Promise<Locator> {
    await this.page.getByTestId('scraping-run-results-reject-selected').click();
    await expect(this.rejectDialog).toBeVisible();
    return this.rejectDialog;
  }
  /** Reject للنتايج المختارة بسبب */
  async rejectSelected(reason: string): Promise<void> {
    const d = await this.openReject();
    await d.getByTestId('scraping-run-results-reject-dialog-reason-input').fill(reason);
    await d.getByTestId('scraping-run-results-reject-dialog-confirm').click();
    await expect(d).toBeHidden({ timeout: 30_000 });
    await closeSuccessDialog(this.page, 5_000).catch(() => undefined);
  }
}
