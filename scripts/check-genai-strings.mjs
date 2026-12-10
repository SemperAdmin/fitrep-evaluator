#!/usr/bin/env node
// CI guard for POA&M 05: the production site must carry no GenAI client code.
//
// Scans every file under a build output directory (text, and binary read as
// latin1 so byte sequences still match) for the strings below. Exits 1 and
// prints file + string for each hit; exits 0 when the directory is clean.
// Exits 2 on a usage error (no directory, or it does not exist).
//
// Usage: node scripts/check-genai-strings.mjs <dir>
// No dependencies. No allow-list: a hit is a failure.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const FORBIDDEN = [
  'api.genai.mil',
  '127.0.0.1',
  'localhost:87',
  ':8443',
  ':8765',
  ':8766',
  ':8767',
  ':8768'
];

/**
 * List every file under a directory, recursively. Symlinks are not followed.
 * @param {string} dir The directory.
 * @returns {string[]} Absolute file paths.
 */
function walk(dir) {
  const out = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p));
    else if (ent.isFile()) out.push(p);
  }
  return out;
}

/**
 * Scan a directory for the forbidden strings.
 * @param {string} dir The build output directory.
 * @returns {{files: number, hits: Array<{file: string, string: string}>}} The result.
 */
export function scan(dir) {
  const root = resolve(dir);
  const files = walk(root);
  const hits = [];
  for (const f of files) {
    const text = readFileSync(f).toString('latin1');
    for (const s of FORBIDDEN) {
      if (text.includes(s)) hits.push({ file: relative(root, f), string: s });
    }
  }
  return { files: files.length, hits };
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const dir = process.argv[2];
  if (!dir) {
    console.error('usage: node scripts/check-genai-strings.mjs <build-output-dir>');
    process.exit(2);
  }
  let st = null;
  try { st = statSync(dir); } catch { st = null; }
  if (!st || !st.isDirectory()) {
    console.error(`check-genai-strings: '${dir}' is not a directory`);
    process.exit(2);
  }
  const { files, hits } = scan(dir);
  if (hits.length) {
    for (const h of hits) console.error(`GENAI STRING FOUND: ${h.file}: ${h.string}`);
    console.error(`check-genai-strings: FAIL, ${hits.length} hit(s) in ${files} file(s) under ${dir}`);
    process.exit(1);
  }
  console.log(`check-genai-strings: OK, ${files} file(s) under ${dir}, none of ${FORBIDDEN.length} strings present`);
}
