import { expect, Page, test } from '@playwright/test';
import { mockGuestApi, mockMemberApi } from './fixtures';

/** W5-08 (A-19; R-05, R-08): sign-in pages and the conversation are focused shells. */

const pageScrolls = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight + 1);

test.describe('sign-in pages', () => {
  test.beforeEach(async ({ page }) => mockGuestApi(page));

  for (const width of [390, 1280]) {
    test(`/login at ${width}: logo-only header, no navigation, no page scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/login');
      await expect(page.locator('.login-card')).toBeVisible();
      await expect(page.locator('.navbar .logo')).toBeVisible();
      await expect(page.locator('.navbar .nav-link, .navbar .btn-primary, .navbar a[aria-label="Search"], .search-bar')).toHaveCount(0);
      await expect(page.locator('app-bottom-nav')).toHaveCount(0);
      await expect(page.locator('app-sidebar')).toHaveCount(0);
      expect(await pageScrolls(page)).toBe(false);
    });
  }

  test('leaving sign-in brings the tab bar back', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/login');
    await expect(page.locator('app-bottom-nav')).toHaveCount(0);
    // In-app navigation, not a reload: the shell has to follow the route.
    // The logo leads to the landing page, which has no tab bar either (W5-16, A-22) ...
    await page.locator('.navbar .logo').click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('app-bottom-nav')).toHaveCount(0);
    // ... and the feed, one tap on, has it again.
    await page.getByRole('link', { name: 'Read the feed first' }).click();
    await expect(page).toHaveURL(/\/feed$/);
    await expect(page.locator('.bottom-nav')).toBeVisible();
  });
});

test.describe('conversation on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await mockMemberApi(page);
    await page.goto('/dm/c1');
    await expect(page.locator('.message').first()).toBeVisible();
  });

  test('has no tab bar and fits the screen: the thread scrolls, the page does not', async ({ page }) => {
    await expect(page.locator('app-bottom-nav')).toHaveCount(0);
    expect(await pageScrolls(page)).toBe(false);
    const list = page.locator('.message-list');
    expect(await list.evaluate(e => e.scrollHeight > e.clientHeight)).toBe(true);
  });

  test('keeps the back link under the header and the composer at the bottom', async ({ page }) => {
    const header = (await page.locator('.navbar').boundingBox())!;
    const back = (await page.locator('.back-link').boundingBox())!;
    const form = (await page.locator('.message-form').boundingBox())!;
    expect(back.y).toBe(header.y + header.height);
    expect(Math.round(form.y + form.height)).toBe(844);
  });

  test('uses a 16px message field, so iOS does not zoom on focus', async ({ page }) => {
    const size = await page.locator('.message-form input').evaluate(e => getComputedStyle(e).fontSize);
    expect(size).toBe('16px');
  });
});
