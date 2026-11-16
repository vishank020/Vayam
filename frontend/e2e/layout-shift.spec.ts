import { expect, test } from '@playwright/test';
import { mockGuestApi } from './fixtures';

/**
 * H-02: the shell must not jump while the first route resolves. Before the fix the
 * desktop shell drew the sidebar's 240px margin, then dropped it when `/` or `/login`
 * resolved to their own chrome: CLS 0.17 in Lighthouse. The session check is answered
 * late, as on a real network, so the route resolves after the first paint.
 *
 * The limit is Core Web Vitals' "good" (0.1). Post detail stays at ~0.065 at >=1280px:
 * the article moves when the post turns out to have a community and the context column
 * opens (W5-15); before the post loads there is nothing to decide that from.
 */
const ROUTES = ['/', '/login', '/feed', '/posts/p-table'];

test.describe('1440px', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const route of ROUTES) {
    test(`no layout shift while ${route} loads`, async ({ page }) => {
      await page.addInitScript(() => {
        const w = window as unknown as { __cls: number };
        w.__cls = 0;
        new PerformanceObserver(list => {
          for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
            if (!e.hadRecentInput) w.__cls += e.value;
          }
        }).observe({ type: 'layout-shift', buffered: true });
      });
      await mockGuestApi(page);
      await page.route('**/api/auth/me', route =>
        new Promise<void>(done => setTimeout(() => done(route.fulfill({ status: 401, json: { status: 401 } })), 400)));
      await page.goto(route);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
      expect(cls, `cumulative layout shift on ${route}`).toBeLessThan(0.1);
    });
  }
});
