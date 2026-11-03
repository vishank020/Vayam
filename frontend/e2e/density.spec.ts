import { expect, Page, test } from '@playwright/test';
import { mockGuestApi } from './fixtures';

/** W5-10 (R-09, R-10): one 16px gutter, edge-to-edge lists, phone order, guest prompts. */
test.describe('phone density (390, guest)', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test.beforeEach(async ({ page }) => mockGuestApi(page));

  const box = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;

  test('feed text starts at the one 16px gutter', async ({ page }) => {
    await page.goto('/feed');
    await expect(page.locator('app-post-card').first()).toBeVisible();
    const feed = await box(page, '.feed-page');
    expect(feed.x).toBe(16);
    expect(feed.width).toBe(358);
  });

  test('communities: an edge-to-edge list and a sign-in prompt instead of Create', async ({ page }) => {
    await page.goto('/communities');
    const card = await box(page, '.community-card');
    expect(card.x).toBe(0);
    expect(card.width).toBe(390);
    await expect(page.getByText('Create community', { exact: true })).toHaveCount(0);
    await expect(page.locator('a', { hasText: 'Sign in to create a community' })).toHaveAttribute('href', /redirectUrl=%2Fcommunities%2Fnew/);
  });

  test('questions: title first, counts under it, edge to edge, sign in to ask', async ({ page }) => {
    await page.goto('/questions');
    const card = await box(page, '.question-card');
    expect(card.x).toBe(0);
    const title = await box(page, '.question-card h3');
    const stats = await box(page, '.question-card .stats');
    expect(title.y).toBeLessThan(stats.y);
    await expect(page.locator('a', { hasText: 'Sign in to ask' })).toHaveAttribute('href', /redirectUrl=%2Fquestions%2Fnew/);
  });

  test('question detail: votes in a row under the body, which gets the width', async ({ page }) => {
    await page.goto('/questions/q1');
    const body = await box(page, '.question-body-col');
    const votes = await box(page, '.question-content .vote-col');
    expect(votes.y).toBeGreaterThanOrEqual(body.y + body.height);
    expect(body.width).toBeGreaterThanOrEqual(358);
    const up = await box(page, '.question-content .vote-btn.upvote');
    expect(up.height).toBeGreaterThanOrEqual(44);
    await expect(page.locator('.question-content .vote-btn.upvote')).toHaveAttribute('aria-label', 'Upvote');
  });

  test('profile: name and handle before the actions; guests get one sign-in link', async ({ page }) => {
    await page.goto('/u/stress_user');
    const name = await box(page, '.display-name');
    const actions = await box(page, '.profile-actions');
    expect(name.y).toBeLessThan(actions.y);
    await expect(page.locator('.profile-actions button')).toHaveCount(0);
    await expect(page.locator('.profile-actions a')).toHaveText('Sign in to follow or message');
  });

  test('the guest header keeps "Sign in" on one line', async ({ page }) => {
    await page.goto('/feed');
    const lines = await page.locator('.navbar .nav-link').evaluate(el => {
      const r = document.createRange();
      r.selectNodeContents(el);
      return new Set(Array.from(r.getClientRects()).map(c => Math.round(c.top))).size;
    });
    expect(lines).toBe(1);
  });
});
