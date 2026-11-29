'use strict';

// startEvaluation (js/evaluation.js) must stop when no traits load. Before this
// guard it cleared the unsaved-changes flag, hid the setup card, and rendered
// an empty trait list, which opened a blank review screen.

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const src = fs.readFileSync(path.join(__dirname, '..', 'js', 'evaluation.js'), 'utf8');

function el(value) {
  return { value, style: { display: '' }, hidden: false, classList: { add() {}, remove() {} } };
}

function load(firepData) {
  const toasts = [];
  const els = {
    marineNameInput: el('SSgt Avery Notional'),
    fromDateInput: el('2025-12-01'),
    toDateInput: el('2026-11-30'),
    reportingSeniorSelect: el('no'),
    evaluatorNameInput: el(''),
    evaluatorCombinedInput: el('Capt Jordan Demo'),
    marineRankSelect: el('SSgt'),
    evaluationOccasionSetup: el('AN'),
    setupCard: el(''),
    howItWorksCard: el(''),
    dataWarning: el(''),
    evaluationContainer: el('')
  };
  let cleared = 0;
  let jumped = 0;
  const ctx = {
    console: { log() {}, error() {}, warn() {} },
    document: {
      getElementById: (id) => els[id] || null,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {}
    },
    getLegalConsentState: () => ({ termsAccepted: true }),
    showToast: (m, t) => toasts.push([m, t]),
    alert: () => {},
    confirm: () => true,
    UIStates: { clearDirty: () => { cleared++; } },
    STEPS: { evaluation: 'evaluation' },
    jumpToStep: () => { jumped++; }
  };
  if (firepData !== undefined) ctx.firepData = firepData;
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  return { ctx, els, toasts, get cleared() { return cleared; }, get jumped() { return jumped; } };
}

test('no trait data: setup stays on screen and the error toast shows', () => {
  const r = load(undefined);
  r.ctx.startEvaluation();
  assert.strictEqual(r.els.setupCard.style.display, '', 'setup card must stay visible');
  assert.strictEqual(r.jumped, 0, 'must not move to the evaluation step');
  assert.strictEqual(r.cleared, 0, 'must not clear the unsaved-changes flag');
  assert.ok(r.toasts.some(([, t]) => t === 'error'), 'an error toast must show');
});

test('missing required sections: setup stays on screen', () => {
  const r = load({ sections: { D: { traits: {} } } });
  r.ctx.startEvaluation();
  assert.strictEqual(r.els.setupCard.style.display, '');
  assert.strictEqual(r.jumped, 0);
  assert.strictEqual(r.cleared, 0);
  assert.ok(r.toasts.some(([, t]) => t === 'error'), 'an error toast must show');
});
