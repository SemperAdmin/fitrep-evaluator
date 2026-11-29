'use strict';

const test = require('node:test');
const assert = require('assert');
const Scan = require('../js/gunnybot/securityScan.js');

test('SSN and EDIPI shapes are blocked', () => {
  for (const t of ['123-45-6789', '123 45 6789', '123456789', 'id 1234567890 here', 'SSN: 987-65-4321.']) {
    const v = Scan.scanForSensitiveData(t);
    assert.strictEqual(v.blocked, true, t);
    assert.strictEqual(v.warn, false, t);
    assert.match(v.message, /synthetic data only/);
  }
});

test('health terms warn once, do not block', () => {
  for (const kw of Scan.PHI_KEYWORDS) {
    const v = Scan.scanForSensitiveData('The Marine took a ' + kw.toUpperCase() + ' course.');
    assert.strictEqual(v.blocked, false, kw);
    assert.strictEqual(v.warn, true, kw);
    assert.match(v.message, /Press the button again/);
  }
});

test('clean text passes; short numbers and the synthetic ID do not trip it', () => {
  for (const t of ['MRO led 12 Marines through 3 field exercises in 2026.', 'MARINE_ALPHA_01 scored 285 on the PFT.', '', 'Qualified 2025-11-03 with 345 points.']) {
    const v = Scan.scanForSensitiveData(t);
    assert.deepStrictEqual([v.blocked, v.warn, v.findings.length], [false, false, 0], t);
  }
});

test('a block wins over a warn; non-strings are treated as empty', () => {
  const v = Scan.scanForSensitiveData('medical 123-45-6789');
  assert.strictEqual(v.blocked, true);
  assert.strictEqual(Scan.scanForSensitiveData(undefined).blocked, false);
});
