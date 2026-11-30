# KIWI automation – notes for Claude Code

Playwright + TypeScript E2E tests for **KIWI** (MoonTech). QA owner: Alaa. Write explanations to her in **Egyptian Arabic**; code, test titles and identifiers stay in English. Keep the Arabic one-line comments above each test (the existing style).

## The 4 parts (one config each – don't mix them)

| Part | Config / project | Folder | Site |
|---|---|---|---|
| Onboarding | `playwright.config.ts` › `onboarding` | `tests/onboarding` | staging-web.mykiwi.vip |
| Provider | `playwright.config.ts` › `provider` | `tests/provider` | staging-web.mykiwi.vip |
| Admin | `playwright.admin.config.ts` › `admin` | `tests/admin` | staging-dashboard.mykiwi.vip |
| Integration | `playwright.admin.config.ts` › `integration` | `tests/integration` | both |
| Landing | `playwright.landing.config.ts` › `landing` / `landing-mobile` | `tests/landing` | staging-web.mykiwi.vip (`/` = AR, `/en`) |

**Do not modify the onboarding / provider code** (`tests/onboarding`, `tests/provider`, `src/pages/provider`, `playwright.config.ts`) unless Alaa asks for it explicitly.

## Business rules that shape the tests

- Provider login and sign-up use a phone number plus the staging OTP **9999**. New test numbers start with `1550`. There is one OTP per minute per number, so never run two copies in parallel.
- The admin user comes from `.env` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`). Never hard-code it, never change the admin email or password, and never commit `.env` or `.auth/`.
- Test data is always named `QA Auto …`, and emails use `example.com`. Anything a test creates is cleaned up in `afterAll`. Catalog items go to Trash, because the admin has no permanent delete. Fees and VAT go back to 0.
- Money on staging is test money (test Visa), so Alaa is OK with money flows. They are still read-only in the suite for now: approve / reject withdrawal, refund, cancel order and change status are only asserted to exist. If they get added later, put them behind an opt-in tag. **Never subscribe to a paid plan**: staging only has the Free plan.
- Coupons can't be deleted from the admin, so their tests only check form validation and cancel.
- Landing app links: **Android (Google Play) is live**:
  - client `com.moontech.kiwiv2`
  - provider `com.moontech.kiwiprovider`
  
  **iOS is not approved yet.** App Store tests are a known bug (R1) until `LANDING_IOS_READY=true`.
- Use only one admin tab at a time.
- The admin suite runs in **Arabic** by default (`ADMIN_LANG=ar`; `ADMIN_LANG=en` is still possible but not part of the regular run). The language is stored on the admin profile and set in `admin-setup`.
  - Never hard-code UI text in English: use `bi('Save')` (it matches English or Arabic, from the admin's own translations in `.auth/admin-i18n.json`).
  - Translated server data uses `DATA` / `both()` / `L()`.
  - Language checks live in `tests/admin/16-i18n.spec.ts`.

## Conventions

- Table tools (sort / pagination / CSV / filters) are shared in `src/admin/TableTools.ts`. Header cells are `<td>` inside `<thead>`.
- Locators: prefer `data-testid`.
  - Admin lists follow `<key>-page`, `<key>-search-input`, `<key>-list-tab-<status>(-count)`, rows `<row>-row-<id>`.
  - Row menus are Radix items **without** `role="menuitem"`, so select them by testid (`src/admin/AdminDetails.ts`).
- Known bugs use `test.fail(true, '<ID> – … (FE/BE)')` plus `knownBug(...)`, and the test title starts with `(BUG <ID>)`. When it "passes unexpectedly", the bug is fixed: remove the `test.fail`.
- Every bug Alaa gets must carry a label: **FE / BE / FE + BE / Data**.
- `skip` always has a clear reason. The `skipReasonReporter` prints it at the end of the run.
- Staging is slow: use `withStableGoto`, generous timeouts, and `retries: 1` (0 for flows that create accounts).

## Commands

```bash
npm run typecheck
npm run test:onboarding  |  npm run test:provider
npm run test:admin       |  npm run test:integration
npm run test:landing     |  npm run test:landing:mobile
npm run test:everything  # all parts in order
```
