# KIWI – Automation Testing using Playwright

Hi 👋 This repo holds the end-to-end tests for **KIWI** on staging, written with **Playwright + TypeScript** by the QA team at MoonTech.

It is split into **4 parts**, each with its own command:

| Part | What it covers | Site | Run |
|---|---|---|---|
| **Onboarding** | a brand-new provider from zero, with a full store | `staging-web.mykiwi.vip` | `npm run test:onboarding` |
| **Provider** | every screen of the provider website | `staging-web.mykiwi.vip` | `npm run test:provider` |
| **Admin** | every screen of the admin dashboard, **in Arabic**: tables (sort / pagination / CSV / filters), details, forms, catalog CRUD, settings, roles, and a full language check (no English left in the Arabic UI) | `staging-dashboard.mykiwi.vip` | `npm run test:admin` |
| **Integration** | data flowing between the parts: onboarding provider → admin, landing contact form → admin, admin catalog → provider | both | `npm run test:integration` |
| **Landing** | the public home page: sections, AR/EN, app links, contact form, sign-up as a provider | `staging-web.mykiwi.vip` | `npm run test:landing` |

Everything in one go: `npm run test:everything` (or `npm run test:everything:headless`). It runs onboarding → provider → admin → landing → integration, in that order (integration needs the account onboarding just created).

### Status (30-11-2026)

All 5 parts pass on staging. The only red-looking tests are the **known bugs** below (they are marked `test.fail()`, so they count as passed while the bug is there). Decisions that shaped the tests:

- The admin is tested **in Arabic only** (`ADMIN_LANG=ar` is the default; `ADMIN_LANG=en` still works).
- Staging has the **Free plan only** (10 branches / 10 workers) – paid-plan tests are skipped, and "all branches" is open on the free plan.
- The provider **profile photo is optional**; country names in English in the Arabic admin are accepted.
- An approved store **can** still be rejected by the admin (not a bug).

The rest of this section explains Onboarding + Provider. Admin and Landing have their own sections further down.

In short, every run does two things:

1. **Onboarding:** it signs up a brand-new provider from zero and builds a full store for them:
   - the store, a branch and working hours;
   - 2 services and 2 workers;
   - a product with an image and a 15% discount;
   - a logo, a cover and gallery photos;
   - a profile photo and an email.
2. **Provider:** it goes through every screen of the provider website on that same new account:
   - login / OTP, profile and dashboard;
   - catalog, products and workers;
   - appointments, orders and reports;
   - wallet, subscription & pricing and discounts;
   - customers and working hours;
   - a health check on every page.

No fixed test accounts and no manual data. Each run starts clean and checks data it created itself.

---

## What you need

- **Node.js 20 or newer** → <https://nodejs.org> (type `node -v` to check)
- **Git**
- Internet access to `staging-web.mykiwi.vip` and `staging.mykiwi.vip`

## Install it (one time only)

```bash
git clone https://github.com/2laamohamed/Kiwi-Automation-Testing-Using-Playwright.git
cd Kiwi-Automation-Testing-Using-Playwright

npm ci                              # installs the packages
npx playwright install chromium     # installs the browser
cp .env.example .env                # on Windows cmd: copy .env.example .env
```

**On Windows** there's a shortcut: just double-click **`setup.bat`**. It does all of the above and checks that everything compiles.

You don't need to change anything in `.env`, because the defaults already point to staging. No passwords are needed: login uses a phone number and the staging test OTP `9999`.

## Run it

### Without opening a browser (headless, the fastest)

```bash
npm run test:headless
```

This runs onboarding first and then all the provider tests.

### Watching the browser while it runs

```bash
npm run test:all
```

Same thing, but you can see every step on screen.

### Only one part

```bash
npm run test:onboarding            # only the new-provider journey
npm run test:provider              # only the provider screens (needs an onboarding run first)
npm run test:onboarding:headless
npm run test:provider:headless
npm run test:ui                    # Playwright UI: pick a single test and debug it
```

### See the report

```bash
npm run report
```

The report opens in your browser. If something failed, click the test to see its **screenshot, video and trace** (a step-by-step replay of what happened).

> ⏱️ Staging can be slow, so give a full run some time, because onboarding builds a whole account from scratch.

---

## How a run works

1. **onboarding** signs up a new provider with a random `1550xxxxxx` number (OTP `9999`), creates all the data above, and saves the session in a local `.auth/` folder. That folder is never pushed to GitHub.
2. **provider-setup** logs in to that same account.
3. **provider** runs every screen on it.

That's why onboarding always goes first. `npm run test:all` and `npm run test:headless` already handle that for you.

A couple of things that are good to know:

- **OTP limit:** the server sends one OTP per minute per number. When it says "please wait", the tests wait about a minute and try again on their own, so a few tests take longer on purpose. Please don't run two copies at the same time.
- **Appointments:** customers make bookings from the customer app, so a brand-new account has none yet. The appointment-details tests are **skipped with a clear reason** in that case, and they run by themselves once the account has a booking.

---

## Reading the results

- ✅ **Passed**: all good.
- 🐞 **Known bug (expected to fail):** it's marked with `test.fail()` and counts as passed while the bug is still there. It's listed at the end of every run.

  | Bug | Where | What's wrong |
  |---|---|---|
  | **L4** | onboarding, add-service dialog | Under "مجموعة الخدمات" the error says "فئة العمل مطلوبة". |

  Once it's fixed, the test turns red with **"passed unexpectedly"**. That's good news: just delete that `test.fail()` line.

- ⏭️ **Skipped:** the reason is printed at the end of the run. Right now staging has **only the free plan**, so the checks that need a paid plan are skipped. They'll run again as soon as paid plans are back.
- 🟡 **Flaky:** a test failed once and passed on the automatic retry. On staging that's almost always a short network drop.

### Tests that don't run by default

| Tag | Why | How to run them |
|---|---|---|
| `@destructive` | They change real data (for example, marking an appointment as "No show"). | `npm run test:destructive` |
| `@needs-data` | They need data a new account doesn't have yet (orders, paid-plan invoices, wallet balance). | `npm run test:needs-data` |

---

## What's inside

```
playwright.config.ts          onboarding + provider (projects, timeouts, retries, reports)
playwright.admin.config.ts    admin + integration
playwright.landing.config.ts  landing (desktop + Android phone)
.env.example                  settings – copy it to .env
setup.bat                     one-click setup for Windows
CLAUDE.md                     notes for Claude Code (VS Code): business rules and conventions of this repo
src/
  config/                     reads .env, OTP settings
  fixtures/                   login and saved sessions (provider)
  pages/provider/             one Page Object per provider screen (the site's e2e data-testids)
  admin/                      admin Page Objects, fixtures and helpers (AdminPages, AdminDetails)
  landing/                    landing Page Object, fixtures and settings
  utils/                      API helper, page health checks, popups, image upload, texts
tests/
  onboarding/                 the new-provider journey
  provider/                   the provider screens (01 … 15)
  admin/                      the admin screens (01 … 15)
  landing/                    the landing page (01 … 05)
  integration/                Admin ↔ Provider and Landing ↔ Admin
  assets/                     image used for uploads
```

Other handy commands:

```bash
npm run typecheck        # check the TypeScript
npm run test:smoke       # a quick smoke run
npm run auth:provider    # force a fresh login
```

**Settings:**

- Desktop Chrome at 1440×900, Arabic (ar-EG), Cairo time.
- 2 workers.
- 3 minutes per test.
- Provider tests retry once. Onboarding never retries, so it doesn't create two accounts.

---

## Admin dashboard & Admin ↔ Provider tests

These live in their own config (`playwright.admin.config.ts`), so the onboarding/provider setup above is untouched.

**Admin in Arabic and English.** The whole admin suite runs in both languages with the same code:

```bash
npm run test:admin        # English
# the admin runs in Arabic by default; for English: cross-env ADMIN_LANG=en npm run test:admin
npm run test:admin:i18n   # only the language checks (16-i18n), in both languages
```

- The admin saves its UI language on the admin user's profile, so `admin-setup` picks the run's language (`ADMIN_LANG`) from the header language menu. The admin stays on the language of the last run.
- `admin-setup` also reads the admin's own translations (English and Arabic) from its JS bundle into `.auth/admin-i18n.json`. Tests write button and message texts once in English with `bi('Save')`, and that matches "Save" or "حفظ".
- Server data that comes translated, such as countries or business types, uses `DATA` / `L()` / `both()` from `src/admin/adminI18n.ts`.

**What `16-i18n` checks, in each language:**

- The translations: every English text has an Arabic one, Arabic texts have no leftover English, and English texts have no Arabic.
- Every screen:
  - `lang` / `dir` are correct;
  - the UI has no text in the other language (column headers, buttons, tabs, labels, titles, sidebar, placeholders);
  - in Arabic, country names and statuses are not shown in English.
- Switching the language from the header on every screen does not crash and keeps you on the same screen.
- Forms: their labels and validation messages are in the UI language (category, coupon, banner, campaign, scraping, staff). Nothing is saved.

**Paid plans are off** (product decision: staging only has the Free plan). The paid-plan tests in `03-plans` and in integration are skipped unless you set `RUN_PAID_PLANS=true`.

**One-time:** add the fixed admin user to your `.env` (it is never pushed to GitHub):

```
ADMIN_EMAIL=...
ADMIN_PASSWORD=...
```

**Run:**

```bash
npm run test:admin                # every admin screen
npm run test:integration          # admin ↔ provider (run onboarding first)
npm run test:admin:headless       # same, without a browser window
npm run test:integration:headless
npm run test:admin:scrape-approve # scraping incl. Approve (accept) of one result
npm run report:admin              # the admin report
```

What they cover:

- **Every screen in the sidebar** opens without errors or 5xx. List screens show their status counts, and search works.
- **Login page**: empty fields, a wrong password, and the redirect when signed out.
- **Catalog**: Business, Service, Product and Equipment categories plus Experience levels. Each one goes through required-field checks, create, search, edit, deactivate, delete to Trash, restore, then delete again.
- **Plans**: the Free plan is checked, and a plan without a country is rejected. A paid test plan is created for Egypt with its prices and branch/worker limits, then deleted.
- **Settings**: VAT, order fee and appointment fee are changed to 5 and set back to 0. Minimum withdrawal, support info and legal pages are checked read-only.
- **Scraping**: a scrape is started with set criteria (`salon`, Beauty Salon, Riyadh, limit 2) and runs until it is Completed. Its results must match the summary, stay within the limit and start as Pending. One result is then rejected; the reject needs a reason. **Approve (accept) does not run by default**: approved stores enter onboarding, and they are real Google Maps businesses. Run it on purpose with `npm run test:admin:scrape-approve`.
- **Stores, Providers, Workers, Customers** (`08`): All = sum of the status tabs, the row menu has the right actions, "View details" opens the details page with its main cards, search by name works. Stores also check the provider link, the Branches quick link and the Approved tab.
- **Orders, Appointments, Reviews** (`09`): status tabs add up and filter the table, row menus (change status / refund / cancel are only checked, never clicked), details pages.
- **Withdrawals, Transactions, Refunds, Wallets, Payment issues** (`10`): read-only. Approve / reject / refund are never clicked.
- **Coupons and Banners** (`11`): owner tabs, the create forms' validation and cancel, details page. Nothing is created, because coupons can't be deleted from the admin.
- **Contact messages and the notifications bell** (`12`): tabs add up, the message details page, the bell panel.
- **Table tools on every list screen** (`13`), found automatically from each screen's testids:
  - every sortable column, ascending and descending: the `sort` URL param is set, and number columns really come back in order;
  - pagination: next / previous / page 2;
  - rows per page (6 / 24);
  - CSV export: a `.csv` file downloads with a header row and data rows;
  - every filter on its own: pick a value → `filter[...]` in the URL → the table loads. Store category and branch/worker store filters also check every row. Reset removes the filter.
- **Branches, Services, Products, Equipment, Countries** (`14`): status tabs, the branch menu, branch details and its quick links (services / products / equipment / workers filtered by the branch), the edit page prefilled, the services view toggle, product search, Egypt and Saudi Arabia among the active countries. Nothing is deleted or switched off.
- **Audiences, Campaigns, Plan subscriptions, Team, Roles** (`15`):
  - Audiences, Campaigns and Team (staff) only check form validation. **No campaign is ever sent**, because campaigns reach real phones.
  - Plan subscriptions are read-only, because staging only has the Free plan.
  - Roles: a `QA Auto Role` is created, edited and deleted.
- **Complaints, Help & support, Landing contact information, Contact messages, Reports, Activity log, Scraped stores and Profile**: all read-only. Nothing is changed and no passwords are touched.
- **Admin ↔ Provider** (on the account onboarding created):
  - the new store and provider show up in the admin;
  - a new service category appears in the provider's service-group list, and a new product category appears in the provider's product form; both disappear once deleted;
  - a new paid plan appears on the provider's pricing page, then disappears;
  - the landing page contact links match the admin contact information.
- **Landing ↔ Admin** (`tests/integration/02-landing-to-admin.spec.ts`):
  - a message sent from the landing contact form shows up in the admin Contact messages with the same name, email, type, subject and text;
  - it also appears in the admin notifications bell;
  - the provider who signed up from the landing page (`npm run test:landing`) shows up in admin Providers.
- **Provider data ↔ Admin** (`tests/integration/03-provider-data-in-admin.spec.ts`, on the onboarding account):
  - the branch shows in the admin with its name and store;
  - its 2 services, its product and its 2nd worker show under that branch in the admin;
  - the provider details show the Free plan;
  - the store details show 1 branch and the right phone.

**Clean-up:** everything the tests create is named `QA Auto …` and is removed at the end, even if a test fails:

- test plans are deleted;
- categories go to the Trash, because the admin has no permanent delete;
- fees and VAT go back to 0.

Use only one admin tab while the tests run.

---

## Landing page tests

They have their own config (`playwright.landing.config.ts`) and run as a signed-out visitor. No `.env` changes are needed.

```bash
npm run test:landing            # desktop + Android phone
npm run test:landing:headless
npm run test:landing:desktop    # desktop only
npm run test:landing:mobile     # Android phone (Pixel 7) only
npm run report:landing
```

What they cover:

- **Page & languages** (`01`):
  - Arabic is the default (`lang=ar`, RTL) and `/en` is English;
  - all 9 sections are there;
  - no raw translation keys, no `null`/`undefined` and no broken images;
  - the language switcher works.
- **Header & sections** (`01`):
  - the menu links scroll to their section;
  - "Get Kiwi Client App" scrolls to the download section;
  - the business button sends a signed-out visitor to sign-up;
  - the How-it-works tabs, care categories and FAQ work.
- **App links** (`02`):
  - **Android only for now**: every Google Play link goes to the client app (`com.moontech.kiwiv2`) or the provider app (`com.moontech.kiwiprovider`);
  - both apps are offered, the links open in a new tab, and clicking one opens the app on play.google.com.
  - **App Store** links are a known bug (**R1**) until Apple approves the apps. Then add `LANDING_IOS_READY=true` to `.env`.
- **Contact & footer** (`03`):
  - contact links are valid;
  - form validation works, including an invalid email;
  - Client / Business owner can be picked, and the subject list has 4 options;
  - a real message is sent (`QA Auto Landing …`, an example.com email) and the form resets;
  - the social links and the Terms page work.
- **Become a provider** (`04`):
  - every "List your business" button goes to sign-up;
  - an empty form and a form without the terms do not continue;
  - **the full journey**: landing → sign-up → OTP 9999 → skip the authenticator → shop setup, on a new `1550…` number;
  - the account is saved to `.auth/landing-provider.json` for the integration test.
- **Android phone** (`05`, `@mobile`): no horizontal scroll, the ☰ menu, tappable Google Play buttons, form validation.

### Known bugs (marked with `test.fail()` – green while the bug is there)

| Bug | Part | What's wrong | Type |
|---|---|---|---|
| **R4** | Admin › Withdrawals | "Delayed" withdrawals are counted in All but sit under no tab | FE + BE |
| **R6** | Admin › Coupons | A store coupon for one service is listed as "Applies to: All". Set `COUPON_SINGLE_SERVICE_CODE`, otherwise it's skipped | FE + BE |
| **N11** | Landing › For business owners | The section has no heading (h1/h2) – accessibility / SEO | FE (Low) |
| **N12** | Admin › Scraped stores | The browser tab title is "Scraping" without "- Kiwi" | FE (Low) |
| **N13** | Admin › translations | 2 Arabic keys missing (`helpSupport.conversation.adminFallback / customerFallback`). This is why replies show "admin" | FE |
| **N14** | Admin › translations | Arabic texts with English in them: login "… مع Name", "Kiwi Hair Salon", "Arabic" instead of "العربية" | FE |
| **N16** | Admin › Campaigns | The audience name in campaign details is not a link to the audience | FE |
| **R1** | Landing › App links | App Store links are the bare `https://apps.apple.com/` | FE / Data |
| **R2** | Landing › Contact / footer | Placeholder contact & social data, and the English Terms page is in Arabic | Data |

## بالعربي باختصار

1. التسطيب: `npm ci`، بعدها `npx playwright install chromium`، بعدها انسخ `.env.example` باسم `.env`. على ويندوز ممكن تدوس دبل كليك على `setup.bat` وهو يعمل الخطوات دي كلها.
2. التشغيل من غير ما المتصفح يفتح: `npm run test:headless`. ولو عايز تتفرج على المتصفح وهو شغال: `npm run test:all`.
3. التقرير: `npm run report`.
4. كل رن بيعمل حساب بروفايدر جديد وداتا جديدة، وتستات البروفايدر بتكمّل على الحساب ده.
5. الباجات المعروفة (الجدول اللي فوق) بتتحسب ناجحة لحد ما تتصلح. والتستات اللي عليها skip مكتوب سببها في آخر الرن.
6. الأدمن بيتست **بالعربي بس**. اكتب `ADMIN_EMAIL` و `ADMIN_PASSWORD` في `.env`، وبعدها `npm run test:admin` و `npm run test:integration` (الربط محتاج onboarding يتشغّل الأول).
7. اللاندنج: `npm run test:landing` (ديسكتوب + موبايل أندرويد). لينكات Google Play لازم تشتغل، أما لينكات App Store فمتعلّمة باج معروف (R1) لحد ما آبل تقبل التطبيقات.
8. الكل مرة واحدة: `npm run test:everything`.
