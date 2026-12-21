import assert from 'node:assert/strict';
import { chromium } from 'playwright';

// Exercise the app with a synthetic profile and empty progress/news tables.
function mockClient() {
  const user = { id: 'local-test', semester: '101' };
  window.mockCalls = [];
  window.supabase = { createClient: () => ({
    auth: { getSession: async () => ({ data: { session: { user } } }) },
    rpc: async name => {
      window.mockCalls.push(name);
      return { data: false };
    },
    from: table => {
      const response = data => {
        window.mockCalls.push(table);
        return { data };
      };
      const query = {
        select: () => query, eq: () => query, order: () => query, range: () => query,
        maybeSingle: async () => response(user),
        then: resolve => resolve(response([]))
      };
      return query;
    }
  }) };
}

export async function run(base) {
  const browser = await chromium.launch();
  try {
    for (const width of [390, 1366]) {
      const page = await browser.newPage({ viewport: { width, height: 844 }, serviceWorkers: 'block' });
      page.setDefaultTimeout(6000);
      const errors = [];
      page.on('pageerror', error => { errors.push(error.message); console.error(error.message); });
      await page.route('**/*', route => new URL(route.request().url()).origin === base
        ? route.continue() : route.abort());
      await page.addInitScript(mockClient);
      try {
        async function openQuiz() {
          await page.goto(base + '/library.html');
          await page.locator('.module-outline > summary').first().click();
          await page.getByRole('button', { name: 'MCQs', exact: true }).first().click();
          await page.locator('.collection-row:visible').first().click();
        }
        await openQuiz();
        const first = page.locator('#module-quiz input[type=radio]').first();
        await first.waitFor({ state: 'attached' });
        const calls = await page.evaluate(() => window.mockCalls);
        console.log('Mock reads through quiz open:', calls.length, calls.join(', '));
        await first.locator('..').click();
        await page.waitForFunction(() => Object.keys(localStorage).some(key =>
          key.includes(':101:answers:') && Object.keys(JSON.parse(localStorage[key])).length));
        await openQuiz();
        await first.waitFor({ state: 'attached' });
        assert.ok(await first.isChecked(), 'Saved choice should survive reopening the quiz');
        await page.getByRole('button', { name: 'See results' }).click();
        await page.getByRole('button', { name: 'Practice again' }).waitFor();
        await page.goto(base + '/lecture.html?id=101-bio101-biochemistry-carbohydrates-20f9f367');
        await page.waitForFunction(() => document.querySelector('#lecture-content').innerText.length > 100);
        await page.goto(base + '/home.html');
        await page.locator('#calendar-body > *').first().waitFor({ state: 'attached' });
        assert.deepEqual(errors, []);
        console.log(width + 'px passed: Library, MCQ answer, restored choice, results, lecture, schedule');
      } catch (error) {
        console.error((await page.locator('body').innerText()).slice(0, 500));
        throw error;
      } finally {
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
}
