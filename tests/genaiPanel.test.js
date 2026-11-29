'use strict';

// Pure parts of js/gunnybot/panel.js: what is sent,
// and that the evaluator name never is.

const test = require('node:test');
const assert = require('assert');
const Panel = require('../js/gunnybot/panel.js');
const Prompts = require('../js/gunnybot/prompts.js');

test('rewrite sends trait, grade and the justification only', () => {
  const content = Panel.buildUserContent('rewrite', {
    text: 'Led the section.',
    trait: { section: 'Mission Accomplishment', trait: 'Proficiency', grade: 'D', gradeNumber: 4 }
  });
  assert.match(content, /Mission Accomplishment - Proficiency/);
  assert.match(content, /Grade: D/);
  assert.match(content, /Led the section\./);
});

test('draft sends trait results and directed comments, never the evaluator', () => {
  const content = Panel.buildUserContent('draft', {
    results: [{ section: 'Leadership', trait: 'Setting the Example', grade: 'F', gradeNumber: 6, justification: 'Ran the range.' }],
    directed: ['Directed Comment: Section A, Item 6a - MRO was the subject of a Medal on 20260101.'],
    evaluatorName: 'CAPT REAL NAME',
    marineName: 'MARINE_ALPHA_01'
  });
  assert.match(content, /Setting the Example: grade F \(6\)\. Justification: Ran the range\./);
  assert.match(content, /Directed comments:\n- Directed Comment/);
  assert.ok(!content.includes('CAPT REAL NAME'));
  assert.ok(!content.includes('MARINE_ALPHA_01'));
});

test('directed comment templates are filled from entries', () => {
  const def = { template: 'MRO got {award_name} on {date}.', fields: [{ key: 'award_name' }, { key: 'date' }] };
  assert.strictEqual(Panel.renderDirectedComment(def, { award_name: 'a medal' }), 'MRO got a medal on {date}.');
  const dyn = { type: 'dynamic', preview: 'pick', options: { a: { template: 'X {d}', fields: [{ key: 'd' }] } } };
  assert.strictEqual(Panel.renderDirectedComment(dyn, {}), 'pick');
  assert.strictEqual(Panel.renderDirectedComment(dyn, { selectedOption: 'a', d: '1' }), 'X 1');
});

test('messages are a system prompt with guardrails, then the user text', () => {
  for (const task of Prompts.ALLOWED_TASKS) {
    const m = Panel.buildMessages(task, 'hello');
    assert.deepStrictEqual(m.map((x) => x.role), ['system', 'user']);
    assert.match(m[0].content, /methodology aid for synthetic data/);
    assert.strictEqual(m[1].content, 'hello');
  }
  assert.strictEqual(Prompts.getSystemPrompt('nope'), null);
  assert.strictEqual(Prompts.getSystemPrompt('__proto__'), null);
});

test('presets cover the justification and Section I fields', () => {
  assert.deepStrictEqual(Panel.PRESETS.start, { targetId: null, tasks: [] });
  assert.deepStrictEqual(Panel.PRESETS.justification, { targetId: 'justificationText', tasks: ['proofread', 'rewrite'] });
  assert.deepStrictEqual(Panel.PRESETS.sectionI, { targetId: 'sectionITextarea', tasks: ['reviewSectionI', 'draft'] });
});

test('start-page setup tells the user to begin in the helper tab', () => {
  assert.match(Panel.START_SETUP_LEAD, /before you start/);
  assert.match(Panel.START_SETUP_LEAD, /cannot move/);
});

test('Section I draft and review send the full evaluation, never names', () => {
  const ctx = {
    text: 'MRO led the section.',
    meta: { occasionType: 'AN', marineRank: 'SSgt', fromDate: '2026-01-01', toDate: '2026-11-30', average: '4.21' },
    results: [{ section: 'Mission Accomplishment', trait: 'Performance', grade: 'E', gradeNumber: 5, justification: 'Ran the range.' }],
    directed: ['Directed Comment. Sect A, Item 6a: MRO received a Navy Achievement Medal.'],
    evaluatorName: 'CAPT REAL NAME',
    marineName: 'SGT REAL NAME'
  };
  for (const task of ['draft', 'reviewSectionI']) {
    const c = Panel.buildUserContent(task, ctx);
    assert.match(c, /Occasion: AN/);
    assert.match(c, /Grade \(rank\) of the MRO: SSgt/);
    assert.match(c, /Reporting period: 2026-01-01 to 2026-11-30/);
    assert.match(c, /FITREP average: 4\.21/);
    assert.match(c, /Performance: grade E \(5\)\. Justification: Ran the range\./);
    assert.match(c, /Directed Comment\. Sect A, Item 6a/);
    assert.ok(!c.includes('REAL NAME'), task);
  }
  assert.match(Panel.buildUserContent('reviewSectionI', ctx), /Section I draft to review:\nMRO led the section\./);
  assert.match(Panel.buildUserContent('draft', ctx), /Existing Section I text to improve:\nMRO led the section\./);
});

test('Section I prompts carry the MCO 1610.7B ch. 4 para 13 rules; others do not', () => {
  for (const task of ['draft', 'reviewSectionI']) {
    const p = Prompts.getSystemPrompt(task);
    assert.match(p, /MCO 1610\.7B chapter 4 paragraph 13/);
    assert.match(p, /Directed Comment\. Sect A, Item 6a:/);
    assert.match(p, /Omit superlative adjectives/);
    assert.match(p, /Unacceptable comments/);
  }
  assert.ok(!Prompts.getSystemPrompt('rewrite').includes('paragraph 13'));
  for (const task of Prompts.ALLOWED_TASKS) assert.match(Prompts.getSystemPrompt(task), /Write plain text only/);
});

test('GunnyBot panels are hidden from print', () => {
  const css = require('fs').readFileSync(require('path').join(__dirname, '..', 'css', 'assistant-panel.css'), 'utf8');
  const print = css.slice(css.indexOf('@media print'));
  assert.ok(css.includes('@media print'), 'no print rule');
  assert.match(print, /\[data-assistant-panel\]/);
  assert.match(print, /\.assistant-panel/);
  assert.match(print, /display:\s*none\s*!important/);
});
