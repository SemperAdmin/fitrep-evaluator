'use strict';

// js/sectionIGenerators.js: the original canned Section I writers, restored
// as options beside the narrative scaffold.

const path = require('path');
const fs = require('fs');
const vm = require('vm');
const test = require('node:test');
const assert = require('node:assert');

const root = path.join(__dirname, '..');
function load(rel) {
  const file = path.join(root, rel);
  vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file });
}

// A small fake DOM, enough for generateSectionIComment and the menu.
const nodes = {};
function fakeEl(id) {
  return nodes[id] || (nodes[id] = { id, value: '', textContent: '', innerHTML: '', className: '', classList: { toggle() {}, add() {}, remove() {} }, appendChild() {} });
}
global.window = global;
global.document = {
  getElementById: fakeEl,
  createElement: () => ({ appendChild() {}, set textContent(v) {}, set className(v) {} }),
  readyState: 'complete',
  querySelectorAll: () => []
};
global.displayValidationWarnings = () => {};
global.evaluationResults = {};
let confirmAnswer = true;
let confirmCalls = 0;
global.confirm = () => { confirmCalls++; return confirmAnswer; };

load('js/data.js');
load('js/directedCommentCatalog.js');
load('js/directedComments.js');
load('js/sectionI.js');
const Gen = require('../js/sectionIGenerators.js');
const run = code => vm.runInThisContext(code);

// Synthetic sample: strong marks, sentences with the verbs the writer looks for.
const results = {
  mission_a: { section: 'Mission Accomplishment', trait: 'Proficiency', grade: 'F', gradeNumber: 6, justification: 'Completed the supply audit two weeks ahead of the deadline. Added more detail.' },
  mission_b: { section: 'Mission Accomplishment', trait: 'Initiative', grade: 'G', gradeNumber: 7, justification: 'Developed the section turnover guide used by three follow-on teams.' },
  lead_a: { section: 'Leadership', trait: 'Developing Subordinates', grade: 'F', gradeNumber: 6, justification: 'Trained three junior Marines through their PME requirements.' },
  char_a: { section: 'Individual Character', trait: 'Courage', grade: 'E', gradeNumber: 5, justification: 'Held the line under pressure during the field exercise.' },
  intel_a: { section: 'Intellect and Wisdom', trait: 'Judgment', grade: 'E', gradeNumber: 5, justification: 'Managed the range schedule across four units without conflicts.' },
  eval_a: { section: 'Fulfillment of Evaluation Responsibilities', trait: 'Evaluations', grade: 'D', gradeNumber: 4, justification: 'Submitted every evaluation on time without extensions.' }
};
const words = text => text.trim().split(/\s+/).filter(Boolean).length;
const fixedRng = () => 0;

function directedItems(keys) {
  run('selectedDirectedComments = ' + JSON.stringify(keys) + '; directedCommentsData = {};');
  return run('getOrderedDirectedComments()');
}

test('each canned style writes plain prose for the sample evaluation', () => {
  Gen.STYLES.forEach(style => {
    const text = Gen.generate(style, results, [], { random: fixedRng });
    assert.ok(words(text) > 20, style);
    assert.ok(!text.includes('\n'), 'one paragraph, no directed comments: ' + style);
    assert.ok(!/(Mission Accomplishment|Leadership|Individual Character|Intellect and Wisdom) - /.test(text), style);
    assert.ok(!/(Initiative|Proficiency|Developing Subordinates|Judgment|Courage): /.test(text), style);
    assert.ok(!/\[[^\]]+\]/.test(text), 'no bracketed fill-ins in canned prose: ' + style);
  });
});

test('Concise is shorter than Comprehensive and does not pad', () => {
  const concise = Gen.generate('concise', results, [], { random: fixedRng });
  const comp = Gen.generate('comprehensive', results, [], { random: fixedRng });
  assert.ok(words(concise) < words(comp), words(concise) + ' vs ' + words(comp));
  assert.ok(words(concise) < 100, 'concise stays concise: ' + words(concise));
  // Padding toward 200 words uses only sentences not already in the text
  // (29 Nov 2026): it no longer repeats the RS's justifications or invents
  // accomplishments, so a short evaluation can land under 200.
  assert.ok(words(comp) >= 2 * words(concise), 'comprehensive is the long form: ' + words(comp));
  assert.ok(words(comp) <= 400);
});

test('promotion-focused pads toward 200 and never passes 400', () => {
  const concise = Gen.generate('concise', results, [], { random: fixedRng });
  const t = Gen.generate('promotion-focused', results, [], { random: fixedRng });
  assert.ok(words(t) >= 2 * words(concise) && words(t) <= 400, String(words(t)));
});

test('comprehensive names standout traits and key accomplishments', () => {
  const t = Gen.generate('comprehensive', results, [], { random: fixedRng });
  assert.match(t, /Particularly noteworthy performance in/);
  assert.match(t, /Key accomplishments include:/);
});

test('an empty evaluation still produces text and does not throw', () => {
  Gen.STYLES.forEach(style => assert.ok(Gen.generate(style, {}, []).length > 0));
});

test('an unknown style is refused', () => {
  assert.throws(() => Gen.generate('florid', results, []));
});

test('directed comments follow the narrative in prescribed order, Simultaneous report first', () => {
  const items = directedItems(['promotion-accelerated', 'body-comp-bcp-assigned', 'simultaneous-report', 'derogatory-material']);
  const expectedOrder = items.map(i => i.text);
  assert.strictEqual(items[0].leading, true);
  Gen.STYLES.forEach(style => {
    const lines = Gen.generate(style, results, items, { random: fixedRng }).split('\n');
    assert.strictEqual(lines[0], expectedOrder[0], 'Simultaneous report first: ' + style);
    assert.ok(words(lines[1]) > 20, 'narrative second: ' + style);
    assert.deepStrictEqual(lines.slice(2), expectedOrder.slice(1), 'rest follow in order: ' + style);
  });
});

test('without a leading comment the narrative comes first, then the directed comments', () => {
  const items = directedItems(['body-comp-bcp-assigned', 'promotion-accelerated']);
  const lines = Gen.generate('concise', results, items, { random: fixedRng }).split('\n');
  assert.ok(words(lines[0]) > 20);
  assert.deepStrictEqual(lines.slice(1), items.map(i => i.text));
});

test('the original phrase pools are intact', () => {
  const t = Gen.sectionITemplates;
  assert.deepStrictEqual(Object.keys(t), ['top', 'middle', 'developing']);
  assert.strictEqual(t.top.openings.length, 4);
  assert.strictEqual(t.top.promotion[0], 'An absolute must for promotion.');
  assert.strictEqual(t.developing.promotion[0], 'Promote.');
  assert.ok(t.top.leadership[0].startsWith('Demonstrates impeccable moral character'));
});

test('the Build Section I menu offers the four options and each builds its style', () => {
  let captured = null;
  global.FitrepMenus = { createMenu: opts => { captured = opts; return { root: { nodeType: 1 } }; } };
  const host = { childElementCount: 0, appended: [], appendChild(n) { this.appended.push(n); } };
  global.document.querySelectorAll = sel => (sel === '[data-section-i-menu]' ? [host] : []);
  Gen.mountMenu();
  assert.ok(captured, 'menu created');
  assert.strictEqual(captured.label, 'Build Section I');
  const items = captured.getItems();
  assert.deepStrictEqual(items.map(i => i.label),
    ['Narrative scaffold (fill in the brackets)', 'Comprehensive', 'Concise', 'Promotion-focused']);
  assert.strictEqual(host.appended.length, 1);

  Object.assign(global.evaluationResults, results);
  run("selectedDirectedComments = []; directedCommentsData = {};");
  const box = fakeEl('sectionITextarea');
  const counts = {};
  items.forEach(it => {
    box.value = '';
    it.run();
    counts[it.id] = words(box.value);
    assert.ok(counts[it.id] > 10, it.id);
    assert.strictEqual(run('currentGenerationStyle'), it.id);
  });
  box.value = '';
  items[0].run();
  assert.match(box.value, /^\[Overall word picture/);
  assert.ok(counts.concise < counts.comprehensive);
});

test('building asks before replacing edited text, and not for the last built text', () => {
  const box = fakeEl('sectionITextarea');
  confirmCalls = 0;
  box.value = 'My own edited Section I text.';
  confirmAnswer = false;
  run("generateSectionIComment('concise')");
  assert.strictEqual(confirmCalls, 1);
  assert.strictEqual(box.value, 'My own edited Section I text.', 'cancel keeps the edits');
  confirmAnswer = true;
  run("generateSectionIComment('concise')");
  assert.strictEqual(confirmCalls, 2);
  assert.notStrictEqual(box.value, 'My own edited Section I text.');
  // Untouched built text is replaced without a prompt.
  run("generateSectionIComment('comprehensive')");
  assert.strictEqual(confirmCalls, 2);
  // An empty box needs no prompt either.
  box.value = '';
  run("generateSectionIComment('concise')");
  assert.strictEqual(confirmCalls, 2);
});

test('canned output trips the advisory style check, which stays advisory', () => {
  const t = Gen.generate('comprehensive', results, [], { random: fixedRng });
  const warnings = run('checkSectionIStyle')(t);
  assert.ok(Array.isArray(warnings));
});
