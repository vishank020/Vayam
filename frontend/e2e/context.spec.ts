import { expect, test } from '@playwright/test';
import { mockGuestApi } from './fixtures';

/** W5-15 (R-13): at ≥1280 real context sits beside the reading column; below, it does not. */
test.describe('large-screen context column', () => {
  test.beforeEach(async ({ page }) => mockGuestApi(page));

  test('community: About beside the posts at 1280, and no About tab', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/c/stress');
    await expect(page.locator('app-post-card').first()).toBeVisible();
    const aside = page.locator('.context-column');
    await expect(aside).toBeVisible();
    await expect(aside).toContainText('1234 members');
    await expect(aside).toContainText('Rules');
    const posts = (await page.locator('.with-context .tab-content').boundingBox())!;
    const box = (await aside.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(posts.x + posts.width);
    expect(posts.width).toBeLessThanOrEqual(680);
    await expect(page.locator('.tabs .tab-about')).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('post detail: the community card beside the article at 1280', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/posts/p-table');
    const aside = page.locator('aside.context-column');
    await expect(aside).toBeVisible();
    await expect(aside.locator('a')).toHaveAttribute('href', '/c/stress');
    await expect(aside).toContainText('1234 members');
    const article = (await page.locator('.post-article').boundingBox())!;
    const box = (await aside.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(article.x + article.width);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('below 1280 the column stays out and the About tab is back', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto('/c/stress');
    await expect(page.locator('app-post-card').first()).toBeVisible();
    await expect(page.locator('.context-column')).toBeHidden();
    await expect(page.locator('.tabs .tab-about')).toBeVisible();
    await page.goto('/posts/p-table');
    await expect(page.locator('.post-article')).toBeVisible();
    await expect(page.locator('aside.context-column')).toHaveCount(0);
  });
});
