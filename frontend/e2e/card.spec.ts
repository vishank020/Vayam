import { expect, test } from '@playwright/test';
import { mockGuestApi } from './fixtures';

/** W5-06 / R-19: the title link is the card's hit area; a near-miss on a control does not open the post. */
test.describe('post card on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await mockGuestApi(page);
    await page.goto('/feed');
    await page.waitForLoadState('networkidle');
  });

  test('tapping the preview opens the post', async ({ page }) => {
    // The title link's hit area covers the preview, so tap the spot rather than the element.
    const box = (await page.locator('app-post-card .body-preview').first().boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page).toHaveURL(/\/posts\/[\w-]+$/);
  });

  test('tapping between the actions stays on the feed', async ({ page }) => {
    const bar = page.locator('app-post-card .action-bar').first();
    const box = (await bar.boundingBox())!;
    const like = (await bar.locator('[aria-label^="Like"]').boundingBox())!;
    // Just right of the vote pair, inside the bar but on no button.
    await page.mouse.click(like.x + like.width * 2 + 12, box.y + box.height / 2);
    await expect(page).toHaveURL(/\/feed$/);
  });

  test('the menu opens its sheet above every card', async ({ page }) => {
    await page.locator('app-post-card .trigger-btn').first().click();
    const cancel = page.locator('.sheet-cancel');
    const box = (await cancel.boundingBox())!;
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, [box.x + box.width / 2, box.y + box.height / 2]);
    expect(hit).toContain('sheet-cancel');
  });
});
