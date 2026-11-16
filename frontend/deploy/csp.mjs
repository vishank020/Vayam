#!/usr/bin/env node
/**
 * Writes the nginx config with a script CSP that names the built index.html's inline
 * code by hash (H-03). The hashes are taken from the build, so editing the pre-paint
 * theme script in src/index.html cannot leave a stale policy behind.
 *
 *   node deploy/csp.mjs <dist/.../index.html> <nginx.conf template> > default.conf
 *
 * Inline <script> blocks get 'sha256-…'. Inline event handlers (Angular's critical-CSS
 * loader writes onload="this.media='all'") need 'unsafe-hashes' plus their hash; without
 * it the stylesheet stays media="print" and the page renders unstyled.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const [indexPath, templatePath] = process.argv.slice(2);
if (!indexPath || !templatePath) {
  console.error('usage: node deploy/csp.mjs <index.html> <nginx.conf>');
  process.exit(2);
}

// The HTML parser turns CRLF and lone CR into LF before the browser hashes inline code, so
// hash what the browser sees: a Windows checkout gives index.html CRLF line endings, and
// hashing the raw bytes produced a policy that blocked the pre-paint script (H-03 drill).
const html = readFileSync(indexPath, 'utf8').replace(/\r\n?/g, '\n');
const template = readFileSync(templatePath, 'utf8');
const hash = text => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;

const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)]
  .map(m => m[1])
  .filter(body => body.trim().length > 0);
const handlers = [...html.matchAll(/\son[a-z]+="([^"]*)"/gi)].map(m => m[1]);

const sources = [...new Set([
  ...scripts.map(hash),
  ...(handlers.length ? ["'unsafe-hashes'"] : []),
  ...handlers.map(hash),
])];

if (!template.includes('__CSP_SCRIPT_HASHES__')) {
  console.error(`${templatePath} has no __CSP_SCRIPT_HASHES__ placeholder`);
  process.exit(1);
}
process.stderr.write(`CSP: ${scripts.length} inline script(s), ${handlers.length} inline handler(s)\n`);
process.stdout.write(template.replaceAll('__CSP_SCRIPT_HASHES__', sources.join(' ')));
