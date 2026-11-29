'use strict';

// GunnyBot answers refresh per step: the reset API clears the answer, status
// and Insert, forgets a pending confirm-once, and aborts a request in flight.

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const Client = require('../js/gunnybot/client.js');
const Keyring = require('../js/gunnybot/keyring.js');
const Panel = require('../js/gunnybot/panel.js');

// ---- a tiny DOM, enough for the answer area and the field menu ----------

function makeEl(tag) {
  const n = {
    tag, children: [], attrs: {}, hidden: false, textContent: '', value: '', listeners: {},
    isConnected: true,
    classList: { add() {} },
    appendChild(c) { n.children.push(c); return c; },
    setAttribute(k, v) { n.attrs[k] = v; },
    getAttribute(k) { return n.attrs[k]; },
    addEventListener(t, f) { n.listeners[t] = f; },
    click() { if (n.listeners.click) n.listeners.click(); },
    dispatchEvent() {}
  };
  Object.defineProperty(n, 'childElementCount', { get: () => n.children.length });
  return n;
}
const fields = {};
global.window = {
  location: { hostname: 'localhost' },
  FitrepMenus: null,
  Evaluation: { state: {} },
  evaluationResults: {}
};
global.document = {
  readyState: 'complete',
  createElement: makeEl,
  getElementById: id => fields[id] || null,
  querySelectorAll: () => []
};
global.Event = function Event(type) { this.type = type; };

function find(node, pred) {
  if (pred(node)) return node;
  for (const c of node.children) { const f = find(c, pred); if (f) return f; }
  return null;
}
const byText = (node, text) => find(node, n => n.tag === 'button' && n.textContent === text);
const byClass = (node, cls) => find(node, n => n.attrs.class === cls && n.attrs['aria-label'] === 'GunnyBot answer');

function deferred() {
  let resolve; let reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
}

let chatCalls = [];
function stubChat(impl) {
  chatCalls = [];
  Client.chat = function (opts) { chatCalls.push(opts); return impl(opts); };
}
const tick = () => new Promise(r => setImmediate(r));

function mountField(name) {
  const items = {};
  global.window.FitrepMenus = {
    createMenu: opts => { items[name] = opts.getItems(); return { root: makeEl('div') }; }
  };
  fields.justificationText = { value: 'Led the section through the field exercise.', dispatchEvent() {} };
  fields.sectionITextarea = { value: 'Section I text.', dispatchEvent() {} };
  const host = makeEl('div');
  host.getAttribute = () => name;
  global.document.querySelectorAll = () => [host];
  Panel.mountAll();
  return { host, root: host.children[1], items: items[name] };
}

test('API surface: resetField and resetAll exist, and unknown names are harmless', () => {
  assert.strictEqual(typeof Panel.resetField, 'function');
  assert.strictEqual(typeof Panel.resetAll, 'function');
  assert.doesNotThrow(() => Panel.resetField('nope'));
  assert.doesNotThrow(() => Panel.resetAll());
});

test('resetField clears the answer, status and Insert button', async () => {
  Keyring.setKey('test-key');
  const d = deferred();
  stubChat(() => d.promise);
  const m = mountField('justification');
  const rewrite = m.items.find(i => i.id === 'rewrite');
  rewrite.run();
  d.resolve({ ok: true, text: 'A rewritten justification.' });
  await tick(); await tick();

  const output = byClass(m.root, 'assistant-output');
  const insert = find(m.root, n => n.tag === 'button' && /^Insert/.test(n.textContent));
  assert.strictEqual(output.textContent, 'A rewritten justification.');
  assert.strictEqual(insert.hidden, false);
  assert.strictEqual(m.root.hidden, false);

  Panel.resetField('justification');
  assert.strictEqual(output.textContent, '');
  assert.strictEqual(insert.hidden, true);
  assert.strictEqual(m.root.hidden, true);
  const status = find(m.root, n => n.attrs.role === 'status');
  assert.strictEqual(status.textContent, '');
  Keyring.clearKey();
});

test('reset aborts the request in flight and a late answer cannot land', async () => {
  Keyring.setKey('test-key');
  const d = deferred();
  let signal = null;
  stubChat(opts => { signal = opts.signal; return d.promise; });
  const m = mountField('justification');
  m.items.find(i => i.id === 'proofread').run();
  assert.ok(signal && signal.aborted === false);

  Panel.resetField('justification');
  assert.strictEqual(signal.aborted, true, 'request was aborted');

  // The answer for the old trait arrives anyway.
  d.resolve({ ok: true, text: 'LATE ANSWER FOR THE OLD TRAIT' });
  await tick(); await tick();
  const output = byClass(m.root, 'assistant-output');
  assert.strictEqual(output.textContent, '');
  assert.strictEqual(m.root.hidden, true);

  // The one-request-at-a-time lock was released, so the new trait can ask.
  const d2 = deferred();
  stubChat(() => d2.promise);
  m.items.find(i => i.id === 'proofread').run();
  assert.strictEqual(chatCalls.length, 1, 'a new request was allowed');
  d2.resolve({ ok: true, text: 'Fresh answer.' });
  await tick(); await tick();
  assert.strictEqual(output.textContent, 'Fresh answer.');
  Keyring.clearKey();
});

test('reset forgets a pending confirm-once', async () => {
  Keyring.setKey('test-key');
  stubChat(() => new Promise(() => {}));
  const m = mountField('justification');
  // A nine-digit run looks like an SSN: the first press only warns.
  fields.justificationText.value = 'Some text 123-45-6789 here.';
  m.items.find(i => i.id === 'proofread').run();
  assert.strictEqual(chatCalls.length, 0, 'first press asks');
  Panel.resetField('justification');
  m.items.find(i => i.id === 'proofread').run();
  assert.strictEqual(chatCalls.length, 0, 'after reset the first press asks again');
  m.items.find(i => i.id === 'proofread').run();
  assert.strictEqual(chatCalls.length, 1, 'second press sends');
  Panel.resetAll();
  Keyring.clearKey();
});

test('resetAll resets every field menu', async () => {
  Keyring.setKey('test-key');
  const d = deferred();
  stubChat(() => d.promise);
  const m = mountField('sectionI');
  global.window.evaluationResults = { a: { section: 'S', trait: 'T', grade: 'D', gradeNumber: 4, justification: 'Ran the range.' } };
  m.items.find(i => i.id === 'reviewSectionI').run();
  d.resolve({ ok: true, text: 'Looks fine.' });
  await tick(); await tick();
  const output = byClass(m.root, 'assistant-output');
  assert.strictEqual(output.textContent, 'Looks fine.');
  Panel.resetAll();
  assert.strictEqual(output.textContent, '');
  global.window.evaluationResults = {};
  Keyring.clearKey();
});

// ---- hooks wired where the dialog and the cards change -------------------

function body(src, name) {
  const i = src.indexOf('function ' + name + '(');
  assert.ok(i >= 0, name);
  return src.slice(i, i + 3000);
}
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

test('the justification dialog resets GunnyBot every time it opens, before it is shown', () => {
  const b = body(read('js/evaluation.js'), 'showJustificationModal');
  const at = b.indexOf("FitrepAssistantPanel.resetField('justification')");
  assert.ok(at > 0, 'hook present');
  assert.ok(at < b.indexOf("modal.classList.add('active')"));
  assert.match(b, /typeof window\.FitrepAssistantPanel\.resetField === 'function'/);
});

test('a new evaluation, Start over, a rebuilt or shown Section I, and a resumed draft all reset', () => {
  assert.match(body(read('js/evaluation.js'), 'startEvaluation'), /FitrepAssistantPanel\.resetAll\(\)/);
  assert.match(body(read('js/utils.js'), 'resetEvaluation'), /FitrepAssistantPanel\.resetAll\(\)/);
  assert.match(body(read('js/sectionI.js'), 'showSectionIGeneration'), /resetField\('sectionI'\)/);
  assert.match(body(read('js/sectionI.js'), 'generateSectionIComment'), /resetField\('sectionI'\)/);
  const p = read('js/persistence.js');
  const apply = p.slice(p.indexOf('function apply(st)'), p.indexOf('function setText'));
  assert.match(apply, /FitrepAssistantPanel\.resetAll\(\)/);
});

test('header dialogs open fresh: a new answer area each time, reset on close', () => {
  const src = read('js/gunnybot/panel.js');
  const open = src.slice(src.indexOf('function openTaskDialog'), src.indexOf('function openConsistencyDialog'));
  assert.match(open, /const answer = createAnswerArea/);
  assert.match(open, /onClose: function \(\) \{ if \(notesBox\) notesBox\.value = ''; answer\.reset\(\); \}/);
});
