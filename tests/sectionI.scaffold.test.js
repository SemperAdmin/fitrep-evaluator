const path = require('path');
const fs = require('fs');
const vm = require('vm');
const test = require('node:test');
const assert = require('node:assert');

// Definition-only load of sectionI.js (DOM is touched only when functions run).
const file = path.join(__dirname, '..', 'js', 'sectionI.js');
vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file });

const PH = vm.runInThisContext('SECTION_I_ADDITIONAL_PLACEHOLDER');

const results = {
  mission_a: { section: 'Mission Accomplishment', trait: 'Proficiency', grade: 'D', gradeNumber: 4, justification: 'Completed the supply audit two weeks early' },
  mission_b: { section: 'Mission Accomplishment', trait: 'Initiative', grade: 'F', gradeNumber: 6, justification: 'Wrote the section turnover guide.' },
  lead_a: { section: 'Leadership', trait: 'Developing Subordinates', grade: 'E', gradeNumber: 5, justification: 'Mentored three Marines through PME.' },
  char_a: { section: 'Individual Character', trait: 'Courage', grade: 'C', gradeNumber: 3, justification: '' }
};
const directed = [
  'Directed Comment: Section A, Item 6a - MRO was the subject of an award on 2026-01-01.',
  'Directed Comment: Section A, Item 6d - second item.'
];
const BANNED = ['exceptional', 'outstanding', 'superb', 'impeccable', 'matchless', 'immensely',
  'absolute', 'finest', 'talented', 'highly', 'must', 'unwavering', 'exemplary', 'noteworthy'];

test('scaffold uses only RS-entered words plus labels', () => {
  const text = global.buildSectionIScaffold(results, directed);
  const lower = text.toLowerCase();
  BANNED.forEach(w => assert.ok(!new RegExp('\\b' + w + '\\b').test(lower), 'banned word: ' + w));
  assert.ok(text.includes('Completed the supply audit two weeks early.'));
  assert.ok(text.includes('Wrote the section turnover guide.'));
  assert.ok(!text.includes('Courage'), 'attribute without justification is not invented');
  // Every word must come from inputs, labels, or the placeholder.
  const allowed = new Set(
    (Object.values(results).map(r => [r.section, r.trait, r.justification].join(' ')).join(' ')
      + ' ' + directed.join(' ') + ' ' + PH)
      .toLowerCase().match(/[a-z0-9']+/g)
  );
  (lower.match(/[a-z0-9']+/g) || []).forEach(w => assert.ok(allowed.has(w), 'added word: ' + w));
});

test('strongest-marked section and attribute come first, grouped by section', () => {
  const text = global.buildSectionIScaffold(results, []);
  assert.ok(text.indexOf('Mission Accomplishment') < text.indexOf('Leadership'));
  assert.ok(text.indexOf('Initiative') < text.indexOf('Proficiency'));
  assert.ok(text.indexOf('Proficiency') < text.indexOf('Leadership'));
});

test('directed comments follow mandatory comments in given order, then placeholder', () => {
  const text = global.buildSectionIScaffold(results, directed);
  const iMand = text.indexOf('Mentored three Marines');
  const i1 = text.indexOf('Item 6a');
  const i2 = text.indexOf('Item 6d');
  const iPh = text.indexOf(PH);
  assert.ok(iMand >= 0 && iMand < i1 && i1 < i2 && i2 < iPh);
  // String form (blank-line separated) keeps order too.
  const s = global.buildSectionIScaffold(results, directed.join('\n\n'));
  assert.strictEqual(s, text);
});

test('no word padding: short input stays short', () => {
  const one = { a: { section: 'Leadership', trait: 'Judgment', grade: 'D', gradeNumber: 4, justification: 'Led the move.' } };
  const text = global.buildSectionIScaffold(one, []);
  const words = text.replace(PH, '').trim().split(/\s+/);
  assert.ok(words.length < 10, 'got ' + words.length);
  const empty = global.buildSectionIScaffold({}, []);
  assert.strictEqual(empty, PH);
});

test('style check flags caps, exclamation, quotes, superlatives with cites', () => {
  const w = global.checkSectionIStyle('He was the BEST! A "finest" Marine, absolutely matchless “here”.');
  const types = w.map(x => x.type);
  ['caps', 'exclamation', 'quotes', 'superlative'].forEach(t => assert.ok(types.includes(t), t));
  assert.ok(w.some(x => x.type === 'caps' && x.match === 'BEST'));
  const sup = w.filter(x => x.type === 'superlative').map(x => x.match);
  ['best', 'finest', 'absolutely', 'matchless'].forEach(s => assert.ok(sup.includes(s), s));
  assert.strictEqual(w.find(x => x.type === 'quotes').count, 4);
  w.forEach(x => assert.ok(/13c\(2\)/.test(x.cite) && x.message));
});

test('style check ignores acronyms, Section/Item refs, and clean text', () => {
  const clean = 'MRO led the MOS school at USMC; RS notes PFT and CFT results. Directed Comment: Section A, Item 6a. NCO and SNCO billets.';
  assert.deepStrictEqual(global.checkSectionIStyle(clean).filter(x => x.type === 'caps'), []);
  assert.deepStrictEqual(global.checkSectionIStyle('Completed the audit and trained six Marines.'), []);
  assert.deepStrictEqual(global.checkSectionIStyle('Immensely helpful.').map(x => x.match), ['immensely']);
});

test('removed generator pieces are gone', () => {
  assert.strictEqual(typeof global.expandCommentToTarget, 'undefined');
  assert.strictEqual(typeof global.sectionITemplates, 'undefined');
  const src = fs.readFileSync(file, 'utf8');
  assert.ok(!/200-400/.test(src));
});
