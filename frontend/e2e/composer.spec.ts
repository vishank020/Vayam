import { expect, test } from '@playwright/test';
import { mockMemberApi } from './fixtures';

/** W5-09 (R-24, R-28, R-30): the composer's decision point is always in reach. */
test.describe('composer on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await mockMemberApi(page);
    await page.goto('/posts/new');
    await expect(page.locator('#title')).toBeVisible();
  });

  test('shows the identity switch and Post at the bottom of the screen, with no tab bar', async ({ page }) => {
    await expect(page.locator('app-bottom-nav')).toHaveCount(0);
    const post = page.locator('.btn-submit');
    await expect(post).toHaveText('Post');
    const box = (await post.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(844);
    await expect(page.locator('.identity-switch')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test('choosing Anonymous changes the button and explains it', async ({ page }) => {
    await page.locator('.identity-option', { hasText: 'Anonymous' }).click();
    await expect(page.locator('.btn-submit')).toHaveText('Post anonymously');
    await expect(page.locator('#identity-note')).toContainText('Vayam still knows it');
  });

  test('while typing the body, the formatting row takes the bottom of the screen', async ({ page }) => {
    await page.locator('#content').fill(Array.from({ length: 60 }, (_, i) => 'Line ' + i).join('\n'));
    await page.locator('#content').focus();
    await expect(page.locator('.action-bar')).toBeHidden();
    const bar = (await page.locator('.md-toolbar').boundingBox())!;
    expect(Math.round(bar.y + bar.height)).toBe(844);
    // Tab moves into the row without dropping out of "typing".
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('.action-bar')).toBeHidden();
    await page.locator('#title').focus();
    await expect(page.locator('.action-bar')).toBeVisible();
  });
});

test('composer at 1280: the preview sits beside the text', async ({ page }) => {
  await mockMemberApi(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/posts/new');
  await page.locator('#content').fill('## Heading');
  await expect(page.locator('.md-preview-content h2')).toHaveText('Heading');
  await expect(page.locator('.md-tab-btn')).toHaveCount(0);
});

test('feed invites a member to post', async ({ page }) => {
  await mockMemberApi(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/feed');
  await page.locator('.compose-prompt').click();
  await expect(page).toHaveURL(/\/posts\/new$/);
});
