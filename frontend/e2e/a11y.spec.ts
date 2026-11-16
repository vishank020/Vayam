import AxeBuilder from '@axe-core/playwright';
import { expect, Page, test } from '@playwright/test';
import { mockGuestApi, mockMemberApi } from './fixtures';

/**
 * H-02: an automated WCAG 2.2 AA scan (axe-core) of every main route at 375, 768,
 * 1024 and 1440px in both themes — labels, names, roles, landmarks and contrast.
 * Keyboard order and the focus ring are covered by the Wave 5 gate pass and the
 * global :focus-visible rule; axe cannot judge them.
 */
const GUEST = [
  '/', '/feed', '/communities', '/c/stress', '/questions', '/questions/q1',
  '/posts/p-table', '/posts/p-short', '/u/stress_user', '/search?q=dev',
  '/login', '/register', '/forgot-password', '/privacy-policy',
];
const MEMBER = [
  '/feed', '/posts/new', '/questions/new', '/communities/new', '/dm', '/dm/c1',
  '/drafts', '/settings', '/settings/account', '/settings/appearance', '/settings/privacy',
];
const WIDTHS = [375, 768, 1024, 1440];
const THEMES = ['light', 'dark'] as const;

async function scan(page: Page, routes: string[]): Promise<string[]> {
  const found: string[] = [];
  for (const route of routes) {
    await page.goto(route);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    for (const v of result.violations) {
      found.push(`${route} ${v.id} (${v.impact}): ${v.nodes.slice(0, 4).map(n => n.target.join(' ')).join(' | ')}`
        + (v.nodes.length > 4 ? ` … ${v.nodes.length} nodes` : ''));
    }
  }
  return found;
}

for (const theme of THEMES) {
  for (const width of WIDTHS) {
    test.describe(`${theme} ${width}px`, () => {
      test.use({ viewport: { width, height: 900 }, colorScheme: theme, hasTouch: width < 1024 });
      test.setTimeout(180_000);

      test('guest routes have no WCAG AA violations', async ({ page }) => {
        await mockGuestApi(page);
        expect(await scan(page, GUEST)).toEqual([]);
      });

      test('member routes have no WCAG AA violations', async ({ page }) => {
        await mockMemberApi(page);
        // The member's stored theme follows the system preference, as a guest's does.
        await page.route('**/api/settings', route => route.fulfill({
          json: { theme: 'system', accentColor: null, anonymousBrowsing: false },
        }));
        expect(await scan(page, MEMBER)).toEqual([]);
      });
    });
  }
}

// Toasts only appear on failures, so the route scans above never see one (H-02 found
// the close button unnamed through Lighthouse). A failed read raises one on purpose.
for (const theme of THEMES) {
  test.describe(`${theme} toast`, () => {
    test.use({ viewport: { width: 375, height: 900 }, colorScheme: theme, hasTouch: true });

    test('an error toast has no WCAG AA violations', async ({ page }) => {
      await mockGuestApi(page);
      await page.route('**/api/posts?**', route => route.abort());
      await page.goto('/');
      await page.locator('.toast').first().waitFor();
      const result = await new AxeBuilder({ page })
        .include('app-toast-container')
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      expect(result.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(' | ')}`)).toEqual([]);
    });
  });
}
