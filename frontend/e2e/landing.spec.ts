import { expect, test } from '@playwright/test';
import { mockGuestApi, mockMemberApi } from './fixtures';

/**
 * W5-16 (A-22; L-01, L-02, L-05, L-09): the landing page sits in front of the app, so it
 * has none of the app's navigation, and its content is centred on the window.
 */
for (const width of [1440, 1024, 768, 375]) {
  test(`/ at ${width}: no sidebar, rail, tab bar or search; hero centred on the window`, async ({ page }) => {
    await mockGuestApi(page);
    await page.setViewportSize({ width, height: 900 });
    await page.goto('/');
    await expect(page.locator('.hero h1')).toBeVisible();
    await expect(page.locator('.recent article')).toHaveCount(2);

    await expect(page.locator('app-sidebar')).toHaveCount(0);
    await expect(page.locator('app-bottom-nav')).toHaveCount(0);
    await expect(page.locator('.navbar .search-bar, .navbar a[aria-label="Search"], .navbar .btn-primary')).toHaveCount(0);
    await expect(page.locator('.navbar .nav-link')).toHaveText('Sign in');

    const { hero, centre } = await page.evaluate(() => {
      const r = document.querySelector('.hero')!.getBoundingClientRect();
      return { hero: r.left + r.width / 2, centre: document.documentElement.clientWidth / 2 };
    });
    expect(Math.abs(hero - centre)).toBeLessThanOrEqual(1);
  });
}

test('/feed at 1440 keeps the app shell', async ({ page }) => {
  await mockGuestApi(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/feed');
  await expect(page.locator('.sidebar')).toBeVisible();
  await expect(page.locator('.navbar .search-bar')).toBeVisible();
});

test('the landing page reaches the feed in-app, and the shell follows', async ({ page }) => {
  await mockGuestApi(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(page.locator('app-bottom-nav')).toHaveCount(0);
  await page.getByRole('link', { name: 'Read the feed first' }).click();
  await expect(page).toHaveURL(/\/feed$/);
  await expect(page.locator('.bottom-nav')).toBeVisible();
});

test('a signed-in member opening / goes to the feed, and the logo points there (Q-L01)', async ({ page }) => {
  await mockMemberApi(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await expect(page).toHaveURL(/\/feed$/);
  await expect(page.locator('.sidebar')).toBeVisible();
  await expect(page.locator('.navbar .logo')).toHaveAttribute('href', '/feed');
});
