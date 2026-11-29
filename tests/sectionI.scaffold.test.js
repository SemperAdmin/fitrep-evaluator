const path = require('path');
const fs = require('fs');
const vm = require('vm');
const test = require('node:test');
const assert = require('node:assert');

// Definition-only load (DOM is touched only when functions run). data.js
// supplies the grade descriptors the scaffold must not echo back.
const dataFile = path.join(__dirname, '..', 'js', 'data.js');
vm.runInThisContext(fs.readFileSync(dataFile, 'utf8'), { filename: dataFile });
const file = path.join(__dirname, '..', 'js', 'sectionI.js');
vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file });

const ph = n => vm.runInThisContext(n);
const OPEN = ph('SECTION_I_OPENING_PLACEHOLDER');
const PERF = ph('SECTION_I_PERFORMANCE_PLACEHOLDER');
const ADDL = ph('SECTION_I_ADDITIONAL_PLACEHOLDER');
const CLOSE = ph('SECTION_I_CLOSE_PLACEHOLDER');
const firepData = ph('firepData');

const results = {
  mission_a: { section: 'Mission Accomplishment', trait: 'Proficiency', grade: 'D', gradeNumber: 4, justification: 'Completed the supply audit two weeks ahead of the deadline.' },
  mission_b: { section: 'Mission Accomplishment', trait: 'Initiative', grade: 'F', gradeNumber: 6, justification: 'wrote the section turnover guide used by three follow-on teams' },
  lead_a: { section: 'Leadership', trait: 'Developing Subordinates', grade: 'E', gradeNumber: 5, justification: 'Mentored three junior Marines through their PME requirements. Added more detail.' },
  char_a: { section: 'Individual Character', trait: 'Courage', grade: 'C', gradeNumber: 3, justification: '' },
  intel_a: { section: 'Intellect and Wisdom', trait: 'Judgment', grade: 'D', gradeNumber: 4, justification: 'Made sound calls on short notice during the field exercise.' },
  eval_a: { section: 'Fulfillment of Evaluation Responsibilities', trait: 'Evaluations', grade: 'B', gradeNumber: 2, justification: 'Submitted every evaluation on time without extensions.' }
};
const directed = [
  'Directed Comment. Sect A, Item 6a: MRO was the subject of an award.',
  'Directed Comment. Sect A, Item 6d: second item.'
];
const BANNED = ['exceptional', 'outstanding', 'superb', 'impeccable', 'matchless', 'immensely',
  'absolute', 'finest', 'talented', 'highly', 'unwavering', 'exemplary', 'noteworthy'];
const para = text => text.split('\n').filter(l => !/^Directed Comment/.test(l));

test('scaffold is one narrative paragraph then directed comment lines, no Section - Trait prefixes', () => {
  const text = global.buildSectionIScaffold(results, directed);
  const lines = text.split('\n');
  assert.strictEqual(lines.length, 3);
  assert.ok(lines[0].startsWith(OPEN));
  assert.ok(lines[0].endsWith(CLOSE));
  assert.ok(lines[0].includes(ADDL));
  assert.strictEqual(lines[1], directed[0]);
  assert.strictEqual(lines[2], directed[1]);
  assert.ok(!/(Mission Accomplishment|Leadership|Individual Character|Intellect and Wisdom) - /.test(text));
  assert.ok(!/(Initiative|Proficiency|Developing Subordinates|Judgment|Courage): /.test(text));
  const lower = text.toLowerCase();
  BANNED.forEach(w => assert.ok(!new RegExp('\\b' + w + '\\b').test(lower), 'banned word: ' + w));
});

test('performance: strongest first, max 3, one per section, first sentence, capitalized, terminal period', () => {
  const body = para(global.buildSectionIScaffold(results, directed))[0];
  const i1 = body.indexOf('Wrote the section turnover guide used by three follow-on teams.');
  const i2 = body.indexOf('Mentored three junior Marines through their PME requirements.');
  const i3 = body.indexOf('Made sound calls on short notice during the field exercise.');
  assert.ok(i1 > 0 && i1 < i2 && i2 < i3, [i1, i2, i3].join());
  assert.ok(!body.includes('supply audit'), 'one per section');
  assert.ok(!body.includes('Added more detail'), 'first sentence only');
  assert.ok(!body.includes('Submitted every evaluation'), 'capped at three');
  assert.ok(!body.includes(PERF));
});

test('descriptor text, filler and short justifications are skipped; placeholder stands in', () => {
  const D = firepData.sections.D.traits.performance;
  const E = firepData.sections.E.traits.courage;
  const bad = {
    a: { section: 'Mission Accomplishment', trait: 'Performance', gradeNumber: 4, justification: D.gradeDescriptions.D },
    b: { section: 'Individual Character', trait: 'Courage', gradeNumber: 6, justification: '  ' + E.description.toUpperCase() },
    c: { section: 'Leadership', trait: 'Judgment', gradeNumber: 5, justification: 'Results achieved during the reporting period.' },
    d: { section: 'Intellect and Wisdom', trait: 'Judgment', gradeNumber: 5, justification: 'Did well overall.' },
    e: { section: 'Leadership', trait: 'Other', gradeNumber: 5, justification: '' }
  };
  const text = global.buildSectionIScaffold(bad, []);
  assert.strictEqual(text, [OPEN, PERF, ADDL, CLOSE].join(' '));
  assert.strictEqual(global.buildSectionIScaffold({}, []), text);
  const mixed = Object.assign({}, bad, { f: { section: 'Mission Accomplishment', trait: 'Proficiency', gradeNumber: 2, justification: 'Rebuilt the training schedule around range availability.' } });
  assert.ok(global.buildSectionIScaffold(mixed, []).includes('Rebuilt the training schedule around range availability.'));
});

test('a long first sentence is cut at a word boundary, about 160 characters', () => {
  const long = 'Led the section through ' + 'a very long list of numbered duties and standing tasks '.repeat(8).trim() + '.';
  const r = { a: { section: 'Leadership', trait: 'Judgment', gradeNumber: 5, justification: long } };
  const body = para(global.buildSectionIScaffold(r, []))[0];
  const fact = body.slice(OPEN.length + 1, body.indexOf(ADDL) - 1);
  assert.ok(fact.length <= 161, 'fact length ' + fact.length);
  assert.ok(fact.endsWith('…'));
  assert.ok(long.startsWith(fact.slice(0, -1)));
});

test('leading directed comments come before the paragraph, others after, in given order', () => {
  const items = [{ text: 'Simultaneous report: x.', leading: true }, { text: 'Directed Comment. Sect A, Item 6a: y.', leading: false }];
  const lines = global.buildSectionIScaffold(results, items).split('\n');
  assert.strictEqual(lines[0], 'Simultaneous report: x.');
  assert.ok(lines[1].startsWith(OPEN));
  assert.strictEqual(lines[2], 'Directed Comment. Sect A, Item 6a: y.');
  assert.strictEqual(global.buildSectionIScaffold(results, directed.join('\n\n')), global.buildSectionIScaffold(results, directed));
});

test('scaffold paragraph stays under the typical length with three facts', () => {
  const words = para(global.buildSectionIScaffold(results, []))[0].split(/\s+/).length;
  assert.ok(words < 100, 'got ' + words);
});

test('style check flags every remaining bracketed fill-in', () => {
  const w = global.checkSectionIStyle(global.buildSectionIScaffold(results, []));
  assert.ok(w.filter(x => x.type === 'placeholder').length >= 4);
  assert.deepStrictEqual(global.checkSectionIStyle('MRO led the section. Promote with peers.').filter(x => x.type === 'placeholder'), []);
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

test('length hint sits near the counter', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /Most Section I comments run about 100&ndash;175 words\./);
});

test('GunnyBot draft and review prompts carry the narrative arc and length', () => {
  const P = require('../js/gunnybot/prompts.js');
  const draft = P.getSystemPrompt('draft');
  assert.match(draft, /ONE flowing narrative paragraph of about 100 to 175 words/);
  assert.match(draft, /opening word picture/);
  assert.match(draft, /concrete performance and impact/);
  assert.match(draft, /additional items/);
  assert.match(draft, /potential and recommendations/);
  assert.match(draft, /Promote with peers/);
  assert.match(draft, /Refer to the Marine as MRO/);
  assert.match(draft, /Never write a list of "Section - Trait:" lines/);
  const review = P.getSystemPrompt('reviewSectionI');
  assert.match(review, /list-style or trait-by-trait/);
  assert.match(review, /100 to 175 words/);
});
