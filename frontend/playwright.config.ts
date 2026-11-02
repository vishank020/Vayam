import { defineConfig } from '@playwright/test';

/**
 * Layout checks that Karma cannot make (A-21). The API is mocked inside each test
 * (e2e/fixtures.ts), so only the Angular dev server is needed. Uses the installed
 * Google Chrome (or CHROME_BIN), so no browser download is required.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env['CI'],
  retries: 0,
  reporter: process.env['CI'] ? 'list' : [['list']],
  use: {
    baseURL: 'http://localhost:4300',
    ...(process.env['CHROME_BIN']
      ? { launchOptions: { executablePath: process.env['CHROME_BIN'] } }
      : { channel: 'chrome' }),
  },
  webServer: {
    command: 'npx ng serve --port 4300',
    url: 'http://localhost:4300',
    reuseExistingServer: !process.env['CI'],
    timeout: 180_000,
  },
});
