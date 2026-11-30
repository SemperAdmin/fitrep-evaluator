'use strict';

// Directed comment notes are shown to users (js/directedComments.js: every
// selected card, and every non-selectable card in the grid). They must read as
// guidance, not as research notes: no "unverified", "inference", "likely a
// typo", or markdown line references (md:1234).

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'directedCommentCatalog.js'), 'utf8');
const ctx = {};
vm.createContext(ctx);
vm.runInContext(src + ';this.C = DIRECTED_COMMENT_CATALOG;', ctx);

test('no directed comment note carries internal research language', () => {
  const bad = /unverified|inference|likely a typo|md:\d/i;
  const hits = ctx.C.filter((e) => bad.test(e.note || '')).map((e) => e.title);
  assert.strictEqual(hits.length, 0, 'internal notes on: ' + hits.join('; '));
});
