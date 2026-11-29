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

test('one key fact per section: the highest-marked attribute, strongest section first', () => {
  const text = global.buildSectionIScaffold(results, []);
  assert.ok(text.indexOf('Mission Accomplishment - Initiative:') === 0);
  assert.ok(text.indexOf('Mission Accomplishment') < text.indexOf('Leadership'));
  assert.ok(!text.includes('Proficiency'), 'lower-marked attribute in the section is left out');
  assert.ok(!text.includes('supply audit'));
  assert.ok(text.includes('Leadership - Developing Subordinates: Mentored three Marines through PME.'));
});

test('only the first sentence of the justification is used', () => {
  const r = { a: { section: 'Leadership', trait: 'Judgment', gradeNumber: 5, justification: 'Led the move in July. Added a second sentence. And a third.' } };
  const text = global.buildSectionIScaffold(r, []);
  assert.ok(text.includes('Judgment: Led the move in July.'));
  assert.ok(!text.includes('second sentence'));
});

test('a long first sentence is cut at a word boundary, about 160 characters', () => {
  const long = 'Led the section through ' + 'a very long list of numbered duties and standing tasks '.repeat(8).trim() + '.';
  const r = { a: { section: 'Leadership', trait: 'Judgment', gradeNumber: 5, justification: long } };
  const text = global.buildSectionIScaffold(r, []);
  const fact = text.split('\n\n')[0].replace('Leadership - Judgment: ', '');
  assert.ok(fact.length <= 161, 'fact length ' + fact.length);
  assert.ok(fact.endsWith('\u2026'));
  assert.ok(long.startsWith(fact.slice(0, -1)), 'cut text is the RS text, unaltered');
  assert.ok(/\s/.test(long.charAt(fact.length - 1)), 'cut falls on a word boundary');
});

test('scaffold stays short: capped at one fact per section for a 13-attribute report', () => {
  const secs = ['Mission Accomplishment', 'Individual Character', 'Leadership', 'Intellect and Wisdom', 'Fulfillment of Evaluation Responsibilities'];
  const many = {};
  for (let i = 0; i < 13; i++) {
    many['k' + i] = { section: secs[i % 5], trait: 'Trait' + i, gradeNumber: 1 + (i % 7),
      justification: 'The Marine completed assigned task number ' + i + ' ahead of schedule. ' + 'Further detail follows here. '.repeat(8) };
  }
  const text = global.buildSectionIScaffold(many, []).replace(PH, '').trim();
  assert.strictEqual((text.match(/ - Trait\d+:/g) || []).length, 5);
  assert.ok(text.length <= 5 * (160 + 80), 'got ' + text.length);
  assert.ok(!text.includes('Further detail'));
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

test('Section I page notes the addendum rule and cites 13c(1)(a)', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /If Section I runs past the space on the form, continue it on an addendum page\./);
  assert.match(html, /MCO 1610\.7B ch\. 4 para 13c\(1\)\(a\)/);
});
