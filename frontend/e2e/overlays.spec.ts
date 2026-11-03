import { expect, test } from '@playwright/test';
import { mockMemberApi } from './fixtures';

/** W5-13 (R-11, R-12): overlays as phone sheets that close on back; settings as screens. */
test.describe('overlays and settings on a phone (390, member)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test.beforeEach(async ({ page }) => mockMemberApi(page));

  test('share-to-DM is a full-screen sheet; back closes it and stays on the page', async ({ page }) => {
    await page.goto('/feed');
    await page.locator('app-post-card .action-pill[aria-label="Share"]').first().click();
    const sheet = page.locator('app-share-dm-modal .modal-content');
    await expect(sheet).toBeVisible();
    const box = (await sheet.boundingBox())!;
    expect([box.x, box.width, box.height]).toEqual([0, 390, 844]);
    await expect(page.locator('app-share-dm-modal .btn-close')).toBeVisible();
    await page.goBack();
    await expect(sheet).toHaveCount(0);
    await expect(page).toHaveURL(/\/feed$/);
  });

  test('the notification panel is a full-width sheet; Escape and back close it', async ({ page }) => {
    await page.goto('/feed');
    await page.locator('.bell-button').click();
    const panel = page.locator('app-notification-bell .dropdown');
    await expect(panel).toBeVisible();
    const box = (await panel.boundingBox())!;
    expect(box.x).toBe(0);
    expect(box.width).toBe(390);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);

    await page.locator('.bell-button').click();
    await expect(panel).toBeVisible();
    await page.goBack();
    await expect(panel).toHaveCount(0);
    await expect(page).toHaveURL(/\/feed$/);
  });

  test('closing with its own button takes its history entry back off', async ({ page }) => {
    await page.goto('/communities');
    await page.locator('.bottom-nav .nav-tab', { hasText: 'Feed' }).click();
    await expect(page).toHaveURL(/\/feed$/);
    await page.locator('app-post-card .action-pill[aria-label="Share"]').first().click();
    await page.locator('app-share-dm-modal .btn-close').click();
    await expect(page.locator('app-share-dm-modal')).toHaveCount(0);
    await expect(page).toHaveURL(/\/feed$/);
    // One back now leaves the feed, as it would have before the sheet opened.
    await page.goBack();
    await expect(page).toHaveURL(/\/communities$/);
  });

  test('settings is a list; a section is its own screen with a way back', async ({ page }) => {
    await page.goto('/settings');
    const list = page.locator('.settings-nav a');
    await expect(list).toHaveCount(7);
    await expect(page.locator('.settings-content')).toBeHidden();
    expect((await list.first().boundingBox())!.height).toBeGreaterThanOrEqual(48);

    await page.locator('.settings-nav a', { hasText: 'Privacy and safety' }).click();
    await expect(page).toHaveURL(/\/settings\/privacy$/);
    await expect(page.locator('.settings-sidebar')).toBeHidden();
    await expect(page.locator('.settings-back')).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/settings$/);
    await expect(list.first()).toBeVisible();

    await page.goto('/settings/account');
    await page.locator('.settings-back').click();
    await expect(page).toHaveURL(/\/settings$/);
  });
});

test('settings at 1280: the sections beside the content, Appearance first', async ({ page }) => {
  await mockMemberApi(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/settings');
  await expect(page.locator('.settings-sidebar')).toBeVisible();
  await expect(page.locator('.settings-content')).toBeVisible();
  await expect(page.locator('.settings-back')).toBeHidden();
  await expect(page.locator('.settings-nav a.active')).toHaveText('Appearance');
});
