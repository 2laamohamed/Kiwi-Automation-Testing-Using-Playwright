/**
 * Fixtures تستات اللاندنج – التستات بتعمل import لـ test من هنا.
 * فيه: landing (الـ page object)، و health لفحص الـ crash / JS errors / API 5xx.
 * page.goto بيعيد لوحده لو النت قطع (staging بطيء).
 */
import { test as base, expect } from '@playwright/test';
import { PageHealth } from '../utils/pageHealth';
import { withStableGoto } from '../utils/stableGoto';
import { LandingPage } from './LandingPage';

type LandingFixtures = {
  landing: LandingPage;
  health: PageHealth;
};

export const test = base.extend<LandingFixtures>({
  page: async ({ page }, use) => {
    withStableGoto(page);
    await use(page);
  },
  health: async ({ page }, use) => use(new PageHealth(page)),
  landing: async ({ page }, use) => use(new LandingPage(page)),
});

export { expect };

/** علامة البج في تقرير HTML (والريبورتر بيلمّها في آخر الرن) */
export function knownBug(id: string, what: string): void {
  test.info().annotations.push({ type: `known bug ${id}`, description: what });
}
