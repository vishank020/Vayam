import { expect, test } from '@playwright/test';
import { mockGuestApi } from './fixtures';

/** W5-12 (R-23): the feed type filter. */
test('a type chip filters the feed through the URL, and back returns to all', async ({ page }) => {
  await mockGuestApi(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/feed');
  await expect(page.locator('app-post-card').first()).toBeVisible();

  const request = page.waitForRequest(r => r.url().includes('/api/posts?') && r.url().includes('type=JOB'));
  await page.locator('.type-chip', { hasText: 'Job' }).click();
  await request;
  await expect(page).toHaveURL(/\/feed\?type=job$/);
  await expect(page.locator('.type-chip[aria-current="page"]')).toHaveText('Job');

  await page.goBack();
  await expect(page).toHaveURL(/\/feed$/);
  await expect(page.locator('.type-chip[aria-current="page"]')).toHaveText('All');

  // The row scrolls inside itself; the page never scrolls sideways.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
