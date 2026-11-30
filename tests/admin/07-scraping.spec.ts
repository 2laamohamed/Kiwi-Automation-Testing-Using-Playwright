// تستات السحب (Scraped Stores) في الأدمن:
//   نعمل عملية سحب بمعايير معيّنة (كلمة بحث + نوع نشاط + مدينة + حد للنتايج) ← معاينة ← نبدأ ← نستنى لحد ما تخلص
//   ← نفتح النتايج ونتأكد إنها مطابقة للملخص ← Reject لنتيجة (بسبب) ← Approve لنتيجة.
//
// ملحوظة مهمة عن الـ Approve: الأدمن بيقول "Approved stores will enter the system for onboarding"،
// والنتايج دي محلات حقيقية من جوجل ماب بأرقام تليفونات حقيقية. عشان كده تست الـ Approve مش بيشتغل في
// الرن العادي – بيشتغل بس لما تطلبيه: npm run test:admin:scrape-approve  (SCRAPE_APPROVE=true)
import { test, expect } from '../../src/admin/fixtures';
import { ScrapingAdmin, ScrapeRun } from '../../src/admin/AdminPages';
import { bi, L, DATA } from '../../src/admin/adminI18n';

// نوع النشاط والمدينة بيظهروا بلغة الأدمن (Beauty Salon / صالون تجميل – Riyadh / الرياض)
const RUN: ScrapeRun = {
  query: 'salon',
  category: L(DATA.beautySalon.en, DATA.beautySalon.ar),
  city: L(DATA.riyadh.en, DATA.riyadh.ar),
  limit: 2,
};
const APPROVE = process.env.SCRAPE_APPROVE === 'true';

test.describe('Scraping – run, review results, reject / approve', () => {
  test.describe.configure({ mode: 'serial' });

  let runId = 0;

  // الفورم فاضي ← رسايل الحقول الإجبارية، ومفيش عملية بتتعمل
  test('empty scraping form shows the required-field errors', async ({ page }) => {
    const s = new ScrapingAdmin(page);
    await s.goto();
    const d = await s.openCreate();
    await d.getByTestId('scrape-run-submit').click();
    for (const msg of [
      'Search query is required',
      'Business category is required',
      'Map location is required',
      'Radius must be at least 1 km',
    ]) {
      await expect(d.getByText(bi(msg)), msg).toBeVisible();
    }
    await d.getByTestId('scrape-run-cancel').click();
    await expect(d).toBeHidden();
  });

  // سحب بالمدينة: salon / Beauty Salon / Riyadh / حد 2 ← المعاينة بتعرض المعايير ← Start ← العملية بتخلص Completed
  test('start a city scrape with given criteria and wait until it completes', async ({ page }) => {
    test.setTimeout(330_000);
    const s = new ScrapingAdmin(page);
    await s.goto();
    const before = await s.runIds();

    const d = await s.fillAndReview(RUN);
    await expect(d.getByTestId('scrape-run-preview-search-name')).toContainText(RUN.query);
    await expect(d.getByTestId('scrape-run-preview-area-type')).toContainText(bi('City', { exact: false }));
    await expect(d.getByTestId('scrape-run-preview-city')).toContainText(RUN.city);

    runId = await s.start(before);
    await expect(s.row(runId)).toContainText(RUN.query);
    await expect(s.row(runId)).toContainText(RUN.city);

    const status = await s.waitFinished(runId);
    expect(status, `scraping run #${runId} finished as`).toBe('Completed');
  });

  // صفحة التفاصيل: المعايير صح، عدد النتايج = Stores Found ومش أكتر من الحد، وكلها Pending
  test('run details: results match the summary, respect the limit and are all Pending', async ({ page }) => {
    test.skip(!runId, 'the scraping run was not created');
    const s = new ScrapingAdmin(page);
    await s.openDetails(runId);
    await expect(page.getByTestId('scraping-run-details-reference')).toHaveText(
      `SCR-${String(runId).padStart(3, '0')}`,
    );
    await expect(page.getByTestId('scraping-run-details-page')).toContainText(RUN.query);
    await expect(page.getByTestId('scraping-run-details-page')).toContainText(RUN.city);

    const found = await s.summary('Stores Found');
    test.skip(found === 0, `Google Maps returned no stores for "${RUN.query}" in ${RUN.city}`);
    expect(found, 'Stores Found respects the Result Limit').toBeLessThanOrEqual(RUN.limit);
    await expect(s.resultRows).toHaveCount(found);
    expect(await s.summary('Stores Approved')).toBe(0);
    expect(await s.summary('Stores Rejected')).toBe(0);
    for (let i = 0; i < found; i++) {
      expect(await s.reviewStatus(s.resultRows.nth(i)), `result ${i + 1}`).toBe('Pending');
    }
  });

  // Reject: من غير سبب مينفعش ← بسبب بتبقى Rejected و Stores Rejected = 1
  test('reject a result: a reason is required, then it becomes Rejected', async ({ page }) => {
    test.skip(!runId, 'the scraping run was not created');
    const s = new ScrapingAdmin(page);
    await s.openDetails(runId);
    test.skip((await s.resultRows.count()) === 0, 'no scraping results to review');
    const first = s.resultRows.first();

    await s.select(first);
    const d = await s.openReject();
    await expect(d).toContainText(bi('will not enter the system', { contains: true }));
    const confirm = d.getByTestId('scraping-run-results-reject-dialog-confirm');
    if (await confirm.isEnabled()) {
      await confirm.click();
      await expect(d, 'reject without a reason must not go through').toBeVisible();
    } else {
      await expect(confirm).toBeDisabled();
    }
    await d.getByTestId('scraping-run-results-reject-dialog-cancel').click();
    await expect(d).toBeHidden();
    expect(await s.reviewStatus(first)).toBe('Pending');

    await s.rejectSelected('QA Auto – automation test reject');
    await s.openDetails(runId);
    expect(await s.reviewStatus(s.resultRows.first())).toBe('Rejected');
    expect(await s.summary('Stores Rejected')).toBe(1);
  });

  // Approve (Accept): النتيجة بتبقى Approved و Stores Approved = 1 – بيشتغل بس مع SCRAPE_APPROVE=true
  test('approve (accept) a result: it becomes Approved', async ({ page }) => {
    test.skip(
      !APPROVE,
      'Approve sends a real Google-Maps store into onboarding – run it on purpose: npm run test:admin:scrape-approve',
    );
    test.skip(!runId, 'the scraping run was not created');
    const s = new ScrapingAdmin(page);
    await s.openDetails(runId);
    const pending = s.resultRows.filter({ hasText: bi('Pending', { exact: false }) });
    test.skip((await pending.count()) === 0, 'no Pending result left to approve');
    const name = (await pending.first().locator('td').nth(2).innerText()).trim();

    await s.select(pending.first());
    const text = await s.approveSelected();
    expect(text).toMatch(bi('enter the system for onboarding', { contains: true }));

    await s.openDetails(runId);
    const row = s.resultRows.filter({ hasText: name }).first();
    expect(await s.reviewStatus(row)).toBe('Approved');
    expect(await s.summary('Stores Approved')).toBe(1);
  });
});
