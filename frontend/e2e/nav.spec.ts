import { expect, test } from '@playwright/test';
import { mockGuestApi } from './fixtures';

/** W5-07 (A-19; R-04, R-06, R-07, R-08): one navigation per width, no drawer. */
test.describe('navigation by width', () => {
  test.beforeEach(async ({ page }) => {
    await mockGuestApi(page);
  });

  test('phone (320): labelled tab bar, search icon, no hamburger or sidebar', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/feed');
    const tabs = page.locator('.bottom-nav .nav-tab');
    await expect(tabs).toHaveCount(4);
    for (const label of ['Feed', 'Communities', 'Q&A', 'Sign in']) {
      const l = page.locator('.bottom-nav .tab-label', { hasText: label });
      await expect(l).toBeVisible();
      // Whole, not ellipsed: "Communities" has to fit at 320.
      expect(await l.evaluate(e => e.scrollWidth <= e.clientWidth)).toBe(true);
    }
    await expect(page.locator('.hamburger')).toHaveCount(0);
    await expect(page.locator('app-sidebar .sidebar')).toBeHidden();
    await expect(page.locator('.search-bar')).toBeHidden();
    await page.locator('.navbar a[aria-label="Search"]').click();
    await expect(page).toHaveURL(/\/search/);
  });

  test('phone: the header ends where the content starts', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/feed');
    const header = (await page.locator('.navbar').boundingBox())!;
    const main = (await page.locator('.app-layout').boundingBox())!;
    expect(header.height).toBe(56);
    expect(main.y).toBe(header.y + header.height);
  });

  test('tablet (768): a labelled rail, no tab bar, search icon', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/feed');
    await expect(page.locator('.bottom-nav')).toBeHidden();
    const rail = page.locator('app-sidebar .sidebar');
    await expect(rail).toBeVisible();
    expect((await rail.boundingBox())!.width).toBe(80);
    for (const label of ['Feed', 'Communities', 'Q&A']) {
      await expect(rail.locator('.nav-label', { hasText: label })).toBeVisible();
    }
    await expect(rail.locator('.legal-section')).toBeHidden();
    const main = (await page.locator('.main-content').boundingBox())!;
    expect(main.x).toBe(80);
    await expect(page.locator('.navbar a[aria-label="Search"]')).toBeVisible();
    await expect(page.locator('.search-bar')).toBeHidden();
  });

  test('desktop (1280): the sidebar and the search field', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/feed');
    await expect(page.locator('.bottom-nav')).toBeHidden();
    expect((await page.locator('app-sidebar .sidebar').boundingBox())!.width).toBe(240);
    await expect(page.locator('.search-bar')).toBeVisible();
    await expect(page.locator('.navbar a[aria-label="Search"]')).toBeHidden();
    await expect(page.locator('app-sidebar .legal-section')).toBeVisible();
  });

  test('guests are not offered Messages anywhere', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/feed');
    await expect(page.locator('app-sidebar a[href="/dm"]')).toHaveCount(0);
  });
});
