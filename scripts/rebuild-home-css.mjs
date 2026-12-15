/*
 * Regenerate the inline homepage subset after editing main.css, homepage
 * markup, or the dynamic class lists in its scripts.
 * Run from anywhere: node scripts/rebuild-home-css.mjs
 * Requires Node and npm; PurgeCSS 7.0.2 is fetched on first use.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const file = join(root, 'index.html');
const original = readFileSync(file, 'utf8');
const start = '<!-- studio-home-main-css:start -->';
const end = '<!-- studio-home-main-css:end -->';
const i = original.indexOf(start);
const j = original.indexOf(end);
if (i < 0 || j < i) throw Error('Homepage CSS markers are missing');
const work = mkdtempSync(join(tmpdir(), 'studio-home-css-'));
try {
  // Exclude the previously generated rules from content detection so obsolete
  // selectors can actually be removed on future runs.
  const content = join(work, 'homepage.html');
  writeFileSync(content, original.slice(0, i) + original.slice(j + end.length));
  const config = join(work, 'purgecss.config.mjs');
  writeFileSync(config, `export const content = [${JSON.stringify(content)}, 'privacy-consent.js', 'assets/js/main.js'];
  export const css = ['assets/css/main.css'];
  export const safelist = {standard: [/^bi-/, /^active$/, /^scrolled$/, /^mobile-nav-active$/]};\n`);
  const result = execFileSync('npm', [
    'exec', '--yes', '--package=purgecss@7.0.2', '--',
    'purgecss', '--config', config
  ], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
  const [{ css }] = JSON.parse(result);
  if (!css || !css.includes('.header')) throw Error('Unexpected homepage CSS output');
  const generated = start + '\n<style>\n' + css.trim() + '\n</style>\n' + end;
  writeFileSync(file, original.slice(0, i) + generated + original.slice(j + end.length));
} finally {
  rmSync(work, { recursive: true, force: true });
}
