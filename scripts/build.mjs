#!/usr/bin/env node
// Production build: assemble the publish directory for GitHub Pages and
// cloud.gov from the repository. No bundler, no dependencies.
//
// Usage: node scripts/build.mjs [outDir]          (default outDir: dist)
//        GENAI_ENABLED=true node scripts/build.mjs  (GunnyBot build, not deployed)
//
// BUILD-TIME FLAG GENAI_ENABLED (POA&M 05). Off unless the value is exactly
// the string 'true'. With it off, which is how every deployed build runs:
//   - js/gunnybot/ and css/assistant-panel.css are not copied;
//   - host-python/ and downloads/ are never copied (in either mode);
//   - every region between @genai-start and @genai-end marker lines in
//     a copied .html, .js or .css file is cut out. index.html marks the
//     GunnyBot script and stylesheet tags this way, js/config.js the loopback
//     helper allowance in the fetch guard, js/headerMenus.js the live GunnyBot
//     menu items. What stays is js/gunnybotNotice.js, the notice-only stub.
// With it on, the marker lines are dropped and the code between them kept.
// The result is checked before the build reports success: no reference to an
// excluded file may remain, and markers must pair up.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// Everything the deployed site serves. Keep equal to what index.html and js/ load.
// The three legal files are the source of the texts js/legalConsent.js shows.
export const SITE_FILES = [
  'index.html', 'styles.css',
  'PRIVACY_POLICY.md', 'TERMS_OF_SERVICE.md', 'AS_IS_DISCLAIMER.md',
  'favicon.ico', 'apple-touch-icon.png', 'apple-touch-icon-precomposed.png', 'robots.txt',
  // cloud.gov staticfile buildpack reads this from the app root (manifest.yml path: dist).
  'Staticfile'
];
export const SITE_DIRS = ['css', 'js', 'assets', 'styles', 'public'];

// Left out of the default build. Paths are relative to the output root, with '/'.
export const GENAI_ONLY = ['js/gunnybot', 'css/assistant-panel.css'];
// A default-build file that still names one of these would load a missing file.
const GENAI_REFS = ['js/gunnybot/', 'css/assistant-panel.css'];
// Never part of the site, whatever the flag.
export const NEVER = ['host-python', 'downloads'];

const MARKED = /\.(html|js|css)$/;
// A marker is a line holding only the marker in a comment:
//   // @genai-start      <!-- @genai-start -->      /* @genai-start */
const marker = (w) => new RegExp('^\\s*(?://\\s*@genai-' + w + '|<!--\\s*@genai-' + w + '\\s*-->|/\\*\\s*@genai-' + w + '\\s*\\*/)\\s*$');
const START = marker('start');
const END = marker('end');

/**
 * Cut or keep the marked GenAI regions of one file's text.
 * @param {string} text File text.
 * @param {boolean} enabled True keeps the regions, false removes them.
 * @param {string} [name] File name, for errors.
 * @returns {string} The text with marker lines removed, and regions cut when disabled.
 * @throws {Error} On a nested, unopened or unclosed marker.
 */
export function stripGenai(text, enabled, name = '(text)') {
  const lines = text.split('\n');
  const out = [];
  let inside = false;
  let opened = 0;
  lines.forEach((line, i) => {
    if (START.test(line)) {
      if (inside) throw new Error(`${name}:${i + 1}: nested @genai-start`);
      inside = true;
      opened = i + 1;
      return;
    }
    if (END.test(line)) {
      if (!inside) throw new Error(`${name}:${i + 1}: @genai-end without @genai-start`);
      inside = false;
      return;
    }
    if (!inside || enabled) out.push(line);
  });
  if (inside) throw new Error(`${name}:${opened}: @genai-start is never closed`);
  return out.join('\n');
}

function walk(dir) {
  const out = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p));
    else if (ent.isFile()) out.push(p);
  }
  return out;
}

const rel = (root, p) => relative(root, p).split(sep).join('/');
const under = (path, prefix) => path === prefix || path.startsWith(prefix + '/');

/**
 * Build the site.
 * @param {{outDir?: string, enabled?: boolean, root?: string, log?: function}} [opts] Options.
 * @returns {{outDir: string, enabled: boolean, files: string[]}} What was written.
 * @throws {Error} When a site path is missing or the output fails its checks.
 */
export function build(opts = {}) {
  const root = opts.root || ROOT;
  const enabled = opts.enabled === true;
  const outDir = resolve(root, opts.outDir || 'dist');
  const log = opts.log || (() => {});
  // Never wipe the repository, a parent of it, or a source folder.
  const protectedDirs = [root, ...SITE_DIRS.map((d) => join(root, d)), ...NEVER.map((d) => join(root, d))];
  if (protectedDirs.includes(outDir) || root.startsWith(outDir + sep)) {
    throw new Error(`refusing to build into ${outDir}`);
  }

  const missing = [...SITE_FILES, ...SITE_DIRS].filter((p) => !existsSync(join(root, p)));
  if (missing.length) throw new Error(`required site path(s) missing: ${missing.join(', ')}`);

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(outDir, { recursive: true });

  const skip = enabled ? NEVER : [...NEVER, ...GENAI_ONLY];
  for (const f of SITE_FILES) cpSync(join(root, f), join(outDir, f));
  for (const d of SITE_DIRS) {
    cpSync(join(root, d), join(outDir, d), {
      recursive: true,
      filter: (src) => !skip.some((s) => under(rel(root, src), s))
    });
  }
  writeFileSync(join(outDir, '.nojekyll'), '');

  const files = walk(outDir).map((p) => rel(outDir, p));
  for (const f of files) {
    if (!MARKED.test(f)) continue;
    const p = join(outDir, f);
    const before = readFileSync(p, 'utf8');
    const after = stripGenai(before, enabled, f);
    if (after !== before) { writeFileSync(p, after); log(`  ${enabled ? 'kept' : 'cut'} GenAI regions: ${f}`); }
  }

  // Self-check: nothing excluded is present or still referenced.
  const problems = [];
  for (const f of files) {
    if (skip.some((s) => under(f, s))) problems.push(`excluded path present: ${f}`);
  }
  if (!enabled) {
    for (const f of files.filter((x) => MARKED.test(x))) {
      const t = readFileSync(join(outDir, f), 'utf8');
      for (const s of GENAI_REFS) if (t.includes(s)) problems.push(`${f} still references ${s}`);
    }
  }
  if (problems.length) throw new Error('build self-check failed:\n  ' + problems.join('\n  '));
  return { outDir, enabled, files };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const enabled = process.env.GENAI_ENABLED === 'true';
  try {
    const r = build({ outDir: process.argv[2] || 'dist', enabled, log: console.log });
    console.log(`build: GENAI_ENABLED=${enabled}. Wrote ${r.files.length} files to ${relative(process.cwd(), r.outDir) || '.'}`);
  } catch (e) {
    console.error('build: ' + e.message);
    process.exit(1);
  }
}
