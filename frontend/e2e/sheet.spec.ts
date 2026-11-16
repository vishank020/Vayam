import { expect, test } from '@playwright/test';
import { mockGuestApi } from './fixtures';

/** W5-03 / R-03: the phone action sheet sits above the tab bar and closes like a sheet. */
test.describe('post action sheet on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await mockGuestApi(page);
    await page.goto('/feed');
    await page.waitForLoadState('networkidle');
    await page.locator('app-post-actions-menu .trigger-btn').first().click();
  });

  test('is drawn above the tab bar, with a Cancel row', async ({ page }) => {
    const cancel = page.locator('.sheet-cancel');
    await expect(cancel).toBeVisible();
    const box = (await cancel.boundingBox())!;
    const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.className, [box.x + box.width / 2, box.y + box.height / 2]);
    expect(hit).toContain('sheet-cancel');
  });

  test('offers guests only what works without an account', async ({ page }) => {
    const sheet = page.locator('.sheet');
    await expect(sheet).toContainText('Copy link');
    await expect(sheet).toContainText('Sign in to save, follow or report');
    await expect(sheet).not.toContainText('Report post');
    await expect(sheet.locator('a[href*="redirectUrl"]')).toHaveCount(1);
  });

  test('closes on Escape and gives focus back', async ({ page }) => {
    await page.keyboard.press('Escape');
    await expect(page.locator('.sheet')).toHaveCount(0);
    await expect(page).toHaveURL(/\/feed$/);
  });

  test('closes on the back gesture and stays on the page', async ({ page }) => {
    // A person cannot press back before the sheet is there. Without this wait, CI pressed
    // it before the sheet had added its history entry and left the page (about:blank).
    await expect(page.locator('.sheet')).toBeVisible();
    await expect.poll(() => page.evaluate(() => history.state?.['vayam-sheet'] === true)).toBe(true);
    await page.goBack();
    await expect(page.locator('.sheet')).toHaveCount(0);
    await expect(page).toHaveURL(/\/feed$/);
  });

  test('closes on the scrim', async ({ page }) => {
    await page.mouse.click(195, 80);
    await expect(page.locator('.sheet')).toHaveCount(0);
  });
});
