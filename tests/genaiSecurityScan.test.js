'use strict';

// Same rules as SemperScribe's GunnyBot screen (redaction.ts, security-utils.ts).
const test = require('node:test');
const assert = require('assert');
const Scan = require('../js/gunnybot/securityScan.js');

test('SSN and EDIPI shapes ask, never block', () => {
  for (const [t, finding] of [
    ['123-45-6789', 'Possible SSN detected'],
    ['123 45 6789', 'Possible SSN detected'],
    ['123456789', 'Possible SSN (nine digits, unseparated)'],
    ['id 1234567890 here', 'Possible EDIPI detected'],
    ['SSN: 987-65-4321.', 'Possible SSN detected']
  ]) {
    const v = Scan.scanForSensitiveData(t);
    assert.strictEqual(v.blocked, false, t);
    assert.strictEqual(v.warn, true, t);
    assert.ok(v.findings.includes(finding), t);
    assert.match(v.message, /press the button again to send anyway/);
    assert.match(v.message, /synthetic data only/);
  }
});

test('health terms are not checked', () => {
  for (const kw of ['medical', 'health', 'hospital', 'prescription', 'clinic']) {
    const v = Scan.scanForSensitiveData('The Marine took a ' + kw.toUpperCase() + ' course.');
    assert.deepStrictEqual([v.blocked, v.warn], [false, false], kw);
  }
});

test('clean text passes; short numbers and the synthetic ID do not trip it', () => {
  for (const t of ['MRO led 12 Marines through 3 field exercises in 2026.', 'MARINE_ALPHA_01 scored 285 on the PFT.', '', 'Qualified 2025-11-03 with 345 points.']) {
    const v = Scan.scanForSensitiveData(t);
    assert.deepStrictEqual([v.blocked, v.warn, v.findings.length], [false, false, 0], t);
  }
});

test('non-strings are treated as empty', () => {
  assert.strictEqual(Scan.scanForSensitiveData(undefined).warn, false);
});
