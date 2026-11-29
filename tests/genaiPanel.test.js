'use strict';

// Pure parts of js/gunnybot/panel.js: the synthetic-ID gate, what is sent,
// and that the evaluator name never is.

const test = require('node:test');
const assert = require('assert');
const Panel = require('../js/gunnybot/panel.js');
const Prompts = require('../js/gunnybot/prompts.js');

test('synthetic-ID gate accepts only the setup pattern', () => {
  for (const ok of ['MARINE_ALPHA_01', 'MARINE_ZULU_99']) assert.strictEqual(Panel.isSyntheticId(ok), true, ok);
  for (const bad of ['', 'John Smith', 'marine_alpha_01', 'MARINE_ALPHA_1', 'MARINE_ALPHA_01 ', '1234567890', 'MARINE_A1_01', null, undefined, 12]) {
    assert.strictEqual(Panel.isSyntheticId(bad), false, String(bad));
  }
});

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
    assert.match(m[0].content, /synthetic-data proof of concept/);
    assert.strictEqual(m[1].content, 'hello');
  }
  assert.strictEqual(Prompts.getSystemPrompt('nope'), null);
  assert.strictEqual(Prompts.getSystemPrompt('__proto__'), null);
});

test('presets cover the justification and Section I fields', () => {
  assert.deepStrictEqual(Panel.PRESETS.start, { targetId: null, tasks: [] });
  assert.deepStrictEqual(Panel.PRESETS.justification, { targetId: 'justificationText', tasks: ['proofread', 'rewrite'] });
  assert.deepStrictEqual(Panel.PRESETS.sectionI, { targetId: 'sectionITextarea', tasks: ['proofread', 'draft'] });
});

test('start-page setup tells the user to begin in the helper tab', () => {
  assert.match(Panel.START_SETUP_LEAD, /before you start/);
  assert.match(Panel.START_SETUP_LEAD, /cannot move/);
});
