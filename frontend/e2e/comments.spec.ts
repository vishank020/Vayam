import { expect, test } from '@playwright/test';
import { mockGuestApi, mockMemberApi } from './fixtures';

/** W5-11 (R-20, R-21, R-22): comments on a phone. */
test.describe('comments on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('meta reads like a post: one line, UI face; pills to touch; no bar above the thread', async ({ page }) => {
    await mockGuestApi(page);
    await page.goto('/posts/p-table');
    const time = page.locator('.comment-time').first();
    await expect(time).toBeVisible();
    expect(await time.evaluate(e => getComputedStyle(e).fontFamily)).not.toContain('monospace');
    const name = (await page.locator('.comment-author-name').first().boundingBox())!;
    const t = (await time.boundingBox())!;
    expect(Math.abs((name.y + name.height / 2) - (t.y + t.height / 2))).toBeLessThanOrEqual(2);
    const like = page.locator('.comment-actions .btn-vote').first();
    expect((await like.boundingBox())!.height).toBeGreaterThanOrEqual(44);
    await expect(like).toHaveAttribute('aria-label', 'Like, 1 like');
    await expect(page.locator('.comments-divider')).toHaveCount(0);
    await expect(page.locator('.login-prompt a')).toHaveText('Sign in');
  });

  test.describe('signed in', () => {
    test.beforeEach(async ({ page }) => {
      await mockMemberApi(page);
      await page.goto('/posts/p-table');
      await expect(page.locator('.comment-item').first()).toBeVisible();
    });

    test('the composer is one line until tapped, then opens focused', async ({ page }) => {
      const prompt = page.locator('.composer-collapsed');
      await expect(prompt).toBeVisible();
      expect((await prompt.boundingBox())!.height).toBeLessThanOrEqual(48);
      await expect(page.locator('.comment-form .md-editor')).toBeHidden();
      await prompt.click();
      await expect(page.locator('.comment-form .md-editor')).toBeVisible();
      await expect(page.locator('.comment-form textarea')).toBeFocused();
      await page.locator('.comment-form .btn-collapse').click();
      await expect(prompt).toBeVisible();
    });

    test('the GIF picker is a sheet on screen, above the tab bar, and closes on Escape', async ({ page }) => {
      await page.locator('.composer-collapsed').click();
      await page.locator('.comment-form .btn-gif').click();
      const sheet = page.locator('.comment-form .gif-picker');
      const box = (await sheet.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
      expect(Math.round(box.y + box.height)).toBe(844);
      const hit = await page.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.gif-picker'), [195, 840]);
      expect(hit).toBe(true);
      await page.keyboard.press('Escape');
      await expect(sheet).toHaveCount(0);
    });

    test('the mention list opens under the field, within the screen', async ({ page }) => {
      await page.locator('.composer-collapsed').click();
      await page.locator('.comment-form textarea').fill('Hi @ad');
      const list = page.locator('.comment-form .mention-dropdown');
      await expect(list).toBeVisible();
      const field = (await page.locator('.comment-form textarea').boundingBox())!;
      const box = (await list.boundingBox())!;
      expect(box.y).toBeGreaterThanOrEqual(field.y + field.height);
      expect(box.x + box.width).toBeLessThanOrEqual(390);
    });
  });
});
