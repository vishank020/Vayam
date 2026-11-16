#!/usr/bin/env node
/**
 * H-02 Lighthouse budgets. Builds with `--configuration production,perf` (production
 * optimisation, but the same-origin /api of environment.ts, as nginx serves it;
 * environment.prod.ts points at a remote host), serves dist/perf the way
 * frontend/nginx.conf does (gzip, SPA fallback, immutable hashed assets), answers /api
 * from the e2e guest fixtures, runs Lighthouse (mobile and desktop) on the main guest
 * routes and exits 1 when a budget is missed.
 *
 *   node perf/lighthouse.mjs              # build, serve, measure
 *   node perf/lighthouse.mjs --no-build   # reuse dist/perf
 *   node perf/lighthouse.mjs --serve      # only serve, to run Lighthouse by hand
 *
 * Lighthouse is pinned and fetched by npx so it is not a project dependency. Chrome
 * is the installed one (CHROME_PATH overrides). Reports land in perf/reports/.
 */
import { spawn } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGzip } from 'node:zlib';
import { guestApiResponse } from '../e2e/fixtures.ts';

const LIGHTHOUSE = 'lighthouse@13.5.0';
const PORT = 4400;
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const DIST = join(ROOT, 'dist', 'perf', 'browser');
const REPORTS = join(ROOT, 'perf', 'reports');
const ROUTES = ['/', '/feed', '/posts/p-table', '/login'];

/**
 * Regression budgets (H-02, measured 2026-11-16). Category scores are 0-100; times in
 * ms; CLS unitless; js is script transfer in kB. Accessibility is held at 100 and CLS
 * at Core Web Vitals' "good" (0.1).
 * - best-practices 96: the one failing audit is the guest's 401 from /api/auth/me,
 *   which the browser logs; a guest has no session, so the 401 is by design.
 * - mobile lcp/fcp sit above "good" (2.5 s / 1.8 s): Lighthouse's mobile run (slow 4G,
 *   4x CPU) paints nothing until Angular boots. Closing that needs prerendering or SSR
 *   of / and /login, not a fix here (TRACKER.md, Known issues). These limits stop it
 *   getting worse.
 */
const BUDGETS = {
  mobile: { performance: 80, accessibility: 100, 'best-practices': 96, seo: 90, lcp: 4000, tbt: 200, cls: 0.1, fcp: 2500, js: 200 },
  desktop: { performance: 95, accessibility: 100, 'best-practices': 96, seo: 90, lcp: 1200, tbt: 100, cls: 0.1, fcp: 900, js: 200 },
};

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain',
};
const GZIP = /^(text\/|application\/(javascript|json)|image\/svg)/;

/** npx needs a shell on Windows; arguments must then contain no spaces. */
function npx(args) {
  return new Promise((resolve, reject) => {
    const child = spawn('npx', args, { stdio: 'inherit', shell: process.platform === 'win32', cwd: ROOT });
    child.on('error', reject);
    child.on('exit', code => (code === 0 ? resolve() : reject(new Error(`npx ${args[0]} exited ${code}`))));
  });
}

if (!process.argv.includes('--no-build') && !process.argv.includes('--serve')) {
  await npx(['ng', 'build', '--configuration', 'production,perf']);
}
if (!existsSync(join(DIST, 'index.html'))) {
  console.error(`No build at ${DIST}. Run without --no-build.`);
  process.exit(2);
}

const server = createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  if (url.pathname.startsWith('/api/')) {
    const answer = guestApiResponse(req.method, url);
    res.writeHead(answer.status, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(answer.json));
  }
  let file = normalize(join(DIST, decodeURIComponent(url.pathname)));
  const isAsset = file.startsWith(DIST) && existsSync(file) && statSync(file).isFile();
  if (!isAsset) file = join(DIST, 'index.html');
  const type = TYPES[extname(file)] ?? 'application/octet-stream';
  const headers = {
    'Content-Type': type,
    // nginx.conf: the shell is never cached, hashed files are immutable.
    'Cache-Control': extname(file) === '.html' ? 'no-cache, no-store, must-revalidate' : 'public, max-age=31536000, immutable',
  };
  if (GZIP.test(type) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) {
    res.writeHead(200, { ...headers, 'Content-Encoding': 'gzip', Vary: 'Accept-Encoding' });
    return createReadStream(file).pipe(createGzip()).pipe(res);
  }
  res.writeHead(200, headers);
  createReadStream(file).pipe(res);
});

await new Promise(resolve => server.listen(PORT, resolve));
if (process.argv.includes('--serve')) {
  console.log(`Serving the build on http://localhost:${PORT} (Ctrl+C to stop)`);
  await new Promise(() => {});
}
mkdirSync(REPORTS, { recursive: true });

const rows = [];
let failed = 0;
try {
  for (const form of ['mobile', 'desktop']) {
    for (const route of ROUTES) {
      const name = `${form}${route === '/' ? '-home' : route.replace(/\//g, '-')}`;
      const out = join(REPORTS, `${name}.json`);
      const args = ['--yes', LIGHTHOUSE, `http://localhost:${PORT}${route}`,
        '--output=json', `--output-path=${out}`, '--quiet',
        '--only-categories=performance,accessibility,best-practices,seo',
        // One token: with shell: true (needed for npx on Windows) a space would split it.
        '--chrome-flags=--headless=new',
        ...(form === 'desktop' ? ['--preset=desktop'] : [])];
      // Async on purpose: a synchronous child would block this process's event loop, and
      // with it the server Lighthouse is loading the page from.
      const run = () => npx(args);
      // One retry for a crashed run (exit code, not a score). A budget miss is never retried.
      try { await run(); } catch { console.warn(`Lighthouse crashed on ${form} ${route}; retrying once.`); await run(); }
      const lhr = JSON.parse(readFileSync(out, 'utf8'));
      const got = {
        performance: Math.round(lhr.categories.performance.score * 100),
        accessibility: Math.round(lhr.categories.accessibility.score * 100),
        'best-practices': Math.round(lhr.categories['best-practices'].score * 100),
        seo: Math.round(lhr.categories.seo.score * 100),
        lcp: Math.round(lhr.audits['largest-contentful-paint'].numericValue),
        tbt: Math.round(lhr.audits['total-blocking-time'].numericValue),
        cls: Number(lhr.audits['cumulative-layout-shift'].numericValue.toFixed(3)),
        fcp: Math.round(lhr.audits['first-contentful-paint'].numericValue),
        js: Math.round((lhr.audits['resource-summary']?.details?.items ?? [])
          .find(i => i.resourceType === 'script')?.transferSize / 1024 || 0),
      };
      const budget = BUDGETS[form];
      const misses = Object.entries(budget).filter(([k, limit]) =>
        ['lcp', 'tbt', 'cls', 'fcp', 'js'].includes(k) ? got[k] > limit : got[k] < limit).map(([k]) => k);
      failed += misses.length;
      rows.push({ form, route, ...got, misses: misses.join(' ') || '—' });
    }
  }
} finally {
  server.close();
}

console.log('\nform     route             perf a11y bp  seo  LCPms  TBTms  CLS    FCPms  JSkB  misses');
for (const r of rows) {
  console.log([r.form.padEnd(8), r.route.padEnd(17), String(r.performance).padStart(4), String(r.accessibility).padStart(4),
    String(r['best-practices']).padStart(3), String(r.seo).padStart(4), String(r.lcp).padStart(6), String(r.tbt).padStart(6),
    String(r.cls).padEnd(6), String(r.fcp).padStart(6), String(r.js).padStart(5), ' ' + r.misses].join(' '));
}
console.log(failed ? `\n${failed} budget miss(es).` : '\nAll budgets met.');
process.exit(failed ? 1 : 0);
