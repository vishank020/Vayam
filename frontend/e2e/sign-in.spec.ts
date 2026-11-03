import { expect, test } from '@playwright/test';
import { mockGuestApi } from './fixtures';

/** W5-04 / R-15, R-16: guests are asked in place, come back after signing in, and can share. */
test.describe('guest on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test.beforeEach(async ({ page }) => {
    await mockGuestApi(page);
    await page.goto('/feed');
    await page.waitForLoadState('networkidle');
  });

  test('a vote opens "Sign in to vote" and stays on the page', async ({ page }) => {
    await page.locator('.action-pill[aria-label^="Like"]').first().click();
    const sheet = page.locator('.sheet');
    await expect(sheet).toContainText('Sign in to vote.');
    await expect(page).toHaveURL(/\/feed$/);
    await expect(sheet.locator('a', { hasText: /^Sign in$/ })).toHaveAttribute('href', '/login?redirectUrl=%2Ffeed');
  });

  test('Cancel closes the sheet', async ({ page }) => {
    await page.locator('.action-pill[aria-label^="Like"]').first().click();
    await page.locator('.sheet-cancel').click();
    await expect(page.locator('.sheet')).toHaveCount(0);
    await expect(page).toHaveURL(/\/feed$/);
  });
});

test.describe('guest on a wide screen', () => {
  test.use({ viewport: { width: 1024, height: 800 }, permissions: ['clipboard-read', 'clipboard-write'] });

  test.beforeEach(async ({ page }) => {
    // No system share sheet, so Share falls back to Copy link.
    await page.addInitScript(() => { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); });
    await mockGuestApi(page);
    await page.goto('/feed');
    await page.waitForLoadState('networkidle');
  });

  test('a vote goes to sign-in with the page to return to', async ({ page }) => {
    await page.locator('.action-pill[aria-label^="Like"]').first().click();
    await expect(page).toHaveURL(/\/login\?redirectUrl=%2Ffeed$/);
  });

  test('Share copies the link instead of asking to sign in', async ({ page }) => {
    await page.locator('.action-pill[aria-label="Share"]').first().click();
    await expect(page.locator('.toast-message')).toHaveText('Link copied.');
    await expect(page).toHaveURL(/\/feed$/);
    await expect(page.locator('app-share-dm-modal')).toHaveCount(0);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/posts\/[\w-]+$/);
  });
});
