'use strict';

// js/persistence.js run for real in a sandbox: round trip, validation of
// untrusted files, and the GenAI key never being part of a draft
// (CHARTER-AMENDMENT-002.md).

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const code = fs.readFileSync(path.join(__dirname, '..', 'js', 'persistence.js'), 'utf8');

function load() {
  const ctx = { console: { log() {}, warn() {}, error() {} } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext([
    'let selectedDirectedComments = [];',
    'let directedCommentsData = {};',
    'let generatedSectionI = "";',
    'let currentGenerationStyle = "scaffold";',
    'const directedComments = { awards: {}, bcp: {}, reenlistment: {} };',
    'window.evaluationMeta = {};',
    'window.evaluationResults = {};',
    'window.navState = { currentTraitIndex: 0, currentEvaluationLevel: "B" };',
    'window.Evaluation = {',
    '  captureNavState() { return Object.assign({}, window.navState); },',
    '  applyNavState(n) { window.navState = Object.assign({}, n); }',
    '};'
  ].join('\n'), ctx);
  vm.runInContext(code, ctx);
  return ctx;
}

function fill(ctx) {
  vm.runInContext([
    'Object.assign(window.evaluationMeta, {',
    '  marineName: "Test Marine", marineRank: "Sgt", fromDate: "2025-01-01", toDate: "2025-12-31",',
    '  evaluatorName: "Test RS", sectionHApplies: false, occasionType: "AN",',
    '  sectionIComments: "Section I text <b>x</b>", directedComments: "Directed",',
    '  sectionA: { note: "future field" }',
    '});',
    'window.evaluationResults.D_mission = { section: "Mission", trait: "Proficiency", grade: "D", gradeNumber: 4, justification: "Did well." };',
    'selectedDirectedComments.push("awards");',
    'directedCommentsData.awards = { award_name: "NAM", date: "20250101" };',
    'generatedSectionI = "gen";',
    'window.navState = { currentTraitIndex: 3, currentEvaluationLevel: "E" };'
  ].join('\n'), ctx);
}

const json = (o) => JSON.stringify(o);
const goodFile = () => {
  const ctx = load();
  fill(ctx);
  return JSON.parse(ctx.FitrepDraft.serialize());
};

test('snapshot carries schema, version, savedAt and the whole meta object', () => {
  const ctx = load();
  fill(ctx);
  const s = JSON.parse(ctx.FitrepDraft.serialize());
  assert.strictEqual(s.schema, 'fitrep-draft');
  assert.strictEqual(s.version, 1);
  assert.ok(!isNaN(Date.parse(s.savedAt)));
  assert.strictEqual(s.meta.sectionA.note, 'future field');
  assert.strictEqual(s.meta.marineName, 'Test Marine');
  assert.deepStrictEqual(s.directed.selected, ['awards']);
  assert.strictEqual(s.nav.currentTraitIndex, 3);
  assert.strictEqual(s.nav.currentEvaluationLevel, 'E');
});

test('round trip restores the working state', () => {
  const a = load();
  fill(a);
  const text = a.FitrepDraft.serialize();
  const before = JSON.parse(text);

  const b = load();
  const r = b.FitrepDraft.loadText(text);
  assert.strictEqual(r.ok, true, r.error);
  const after = JSON.parse(b.FitrepDraft.serialize());
  for (const k of ['schema', 'version', 'step', 'meta', 'results', 'directed', 'sectionI', 'nav']) {
    assert.strictEqual(json(after[k]), json(before[k]), k);
  }
  assert.strictEqual(json(b.evaluationMeta), json(a.evaluationMeta));
  assert.strictEqual(b.navState.currentTraitIndex, 3);
});

test('the GenAI key is never serialized, even if it reaches the meta object', () => {
  const ctx = load();
  fill(ctx);
  vm.runInContext('evaluationMeta.genaiKey = "sk-SECRET-123"; evaluationMeta.apiKey = "sk-SECRET-456"; evaluationMeta.nested = { Authorization: "Bearer SECRET-789", ok: 1 };', ctx);
  const text = ctx.FitrepDraft.serialize();
  assert.ok(!/SECRET/.test(text));
  assert.ok(!/genai/i.test(text));
  assert.strictEqual(JSON.parse(text).meta.nested.ok, 1);
});

test('a loaded file cannot carry a key back in', () => {
  const f = goodFile();
  f.meta.apiKey = 'sk-SECRET-1';
  f.meta.nested = { token: 'SECRET-2', ok: 1 };
  const ctx = load();
  assert.strictEqual(ctx.FitrepDraft.loadText(json(f)).ok, true);
  assert.ok(!/SECRET/.test(json(ctx.evaluationMeta)));
});

test('rejects wrong schema, wrong version, and non-objects', () => {
  const ctx = load();
  const f = goodFile();
  assert.strictEqual(ctx.FitrepDraft.parse(json(Object.assign({}, f, { schema: 'other' }))).ok, false);
  assert.strictEqual(ctx.FitrepDraft.parse(json(Object.assign({}, f, { version: 2 }))).ok, false);
  assert.strictEqual(ctx.FitrepDraft.parse(json(Object.assign({}, f, { version: '1' }))).ok, false);
  for (const t of ['[]', '"x"', '123', 'null', 'not json', '', '{']) {
    assert.strictEqual(ctx.FitrepDraft.parse(t).ok, false, t);
  }
});

test('rejects wrong types', () => {
  const ctx = load();
  const bad = [
    (f) => { f.meta = 'x'; },
    (f) => { f.meta.marineName = 5; },
    (f) => { f.meta.marineName = ''; },
    (f) => { f.meta.sectionHApplies = 'yes'; },
    (f) => { f.results = []; },
    (f) => { f.results.D_mission.grade = 'Z'; },
    (f) => { f.results.D_mission.justification = 12; },
    (f) => { f.results['bad key!'] = { grade: 'A' }; },
    (f) => { f.directed.selected = 'awards'; },
    (f) => { f.directed.selected = [1]; },
    (f) => { f.directed.data = { awards: { a: 1 } }; },
    (f) => { f.sectionI.text = 5; },
    (f) => { f.nav.currentTraitIndex = -1; },
    (f) => { f.nav.currentTraitIndex = 1.5; },
    (f) => { f.nav.currentEvaluationLevel = 'H'; },
    (f) => { f.step = 'hax'; },
    (f) => { f.savedAt = 'yesterday-ish'; }
  ];
  bad.forEach((mut, i) => {
    const f = goodFile();
    mut(f);
    assert.strictEqual(ctx.FitrepDraft.parse(json(f)).ok, false, 'case ' + i);
  });
});

test('rejects oversized input (> 2 MB)', () => {
  const ctx = load();
  const f = goodFile();
  f.meta.sectionIComments = 'x'.repeat(2 * 1024 * 1024 + 10);
  const r = ctx.FitrepDraft.parse(json(f));
  assert.strictEqual(r.ok, false);
  assert.match(r.error, /2 MB/);
});

test('rejects prototype-pollution keys at any depth, and pollutes nothing', () => {
  const ctx = load();
  const f = goodFile();
  const base = json(f);
  const attacks = [
    base.replace('{', '{"__proto__":{"polluted":true},'),
    base.replace('"sectionA":{', '"sectionA":{"__proto__":{"polluted":true},'),
    base.replace('"directed":{', '"directed":{"constructor":{"prototype":{"polluted":true}},'),
    base.replace('"results":{', '"results":{"__proto__":{"grade":"A"},')
  ];
  attacks.forEach((t, i) => {
    assert.ok(t !== base, 'attack ' + i + ' applied');
    const r = ctx.FitrepDraft.loadText(t);
    assert.strictEqual(r.ok, false, 'attack ' + i);
  });
  assert.strictEqual(vm.runInContext('({}).polluted', ctx), undefined);
  assert.strictEqual(({}).polluted, undefined);
});

test('rejects absurdly deep nesting', () => {
  const ctx = load();
  const f = goodFile();
  const deep = {};
  let cur = deep;
  for (let i = 0; i < 40; i++) { cur.n = {}; cur = cur.n; }
  f.meta.deep = deep;
  assert.strictEqual(ctx.FitrepDraft.parse(json(f)).ok, false);
});

test('a rejected file changes nothing', () => {
  const ctx = load();
  fill(ctx);
  const before = json(ctx.evaluationMeta) + json(ctx.evaluationResults);
  const f = goodFile();
  f.nav.currentTraitIndex = 'x';
  assert.strictEqual(ctx.FitrepDraft.loadText(json(f)).ok, false);
  assert.strictEqual(json(ctx.evaluationMeta) + json(ctx.evaluationResults), before);
});

test('unknown directed-comment keys are dropped on load', () => {
  const f = goodFile();
  f.directed.selected = ['awards', 'not_a_real_comment'];
  f.directed.data.not_a_real_comment = { a: 'b' };
  const ctx = load();
  assert.strictEqual(ctx.FitrepDraft.loadText(json(f)).ok, true);
  assert.strictEqual(vm.runInContext('JSON.stringify(selectedDirectedComments)', ctx), '["awards"]');
});

test('download filename is fitrep-draft-YYYYMMDD-HHMM.json', () => {
  const ctx = load();
  assert.strictEqual(ctx.FitrepDraft.fileName(new Date(2026, 10, 29, 7, 5)), 'fitrep-draft-20261129-0705.json');
});

test('every app script still parses (legal text lives in template literals)', () => {
  const dir = path.join(__dirname, '..', 'js');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
  for (const f of files) {
    assert.doesNotThrow(() => new vm.Script(fs.readFileSync(path.join(dir, f), 'utf8'), { filename: f }), f);
  }
});

test('old drafts that carry Section B or C text still load; those fields are ignored', () => {
  const file = goodFile();
  file.meta.sectionB = '- old billet text';
  file.meta.sectionC = '- old accomplishments';
  const ctx = load();
  const res = ctx.FitrepDraft.parse(json(file));
  assert.strictEqual(res.ok, true);
  assert.strictEqual(res.state.meta.sectionB, undefined);
  assert.strictEqual(res.state.meta.sectionC, undefined);
  assert.strictEqual(res.state.meta.marineName, 'Test Marine');
});
