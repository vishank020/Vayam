import { expect, test } from '@playwright/test';
import { mockGuestApi } from './fixtures';

/**
 * A-21 / W5-02: no main route scrolls sideways. On a phone a too-wide page does
 * not just scroll — the browser widens the layout viewport and drags the fixed
 * header and tab bar off-screen with it.
 */
const ROUTES = [
  '/', '/feed', '/communities', '/c/stress', '/questions', '/questions/q1',
  '/posts/p-table', '/posts/p-short', '/u/stress_user', '/search?q=dev',
  '/login', '/register', '/privacy-policy',
];
const WIDTHS = [360, 768, 1024];

for (const width of WIDTHS) {
  test.describe(`${width}px`, () => {
    test.use({ viewport: { width, height: 800 }, hasTouch: width < 1024, isMobile: false });

    for (const route of ROUTES) {
      test(`no horizontal overflow on ${route}`, async ({ page }) => {
        await mockGuestApi(page);
        await page.goto(route);
        await page.waitForLoadState('networkidle');
        await page.evaluate(() => document.fonts.ready);
        // Measure the route itself: a redirect (to /login, say) would pass on the wrong page.
        expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe(route);

        const offenders = await page.evaluate(() => {
          const vw = document.documentElement.clientWidth;
          const clipped = (el: Element) => {
            for (let a = el.parentElement; a; a = a.parentElement) {
              const o = getComputedStyle(a).overflowX;
              if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') return true;
            }
            return false;
          };
          const wide = [...document.querySelectorAll('body *')].filter(el => {
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.right > vw + 1 && !clipped(el);
          });
          // innermost offenders: wide elements with no wide child point at the cause
          const inner = wide.filter(el => ![...el.children].some(c => wide.includes(c)));
          return {
            overflow: document.documentElement.scrollWidth - vw,
            elements: inner.slice(0, 6).map(el => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`),
          };
        });

        expect(offenders.overflow, `scroll width exceeds viewport; widest: ${offenders.elements.join(', ')}`)
          .toBeLessThanOrEqual(0);
      });
    }
  });
}
