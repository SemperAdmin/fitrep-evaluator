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

test('presets cover the justification, Section B, C and I fields, and nothing else', () => {
  assert.deepStrictEqual(Object.keys(Panel.PRESETS).sort(), ['justification', 'sectionB', 'sectionC', 'sectionI']);
  assert.deepStrictEqual(Panel.PRESETS.justification, { targetId: 'justificationText', tasks: ['proofread', 'rewrite'] });
  assert.deepStrictEqual(Panel.PRESETS.sectionI, { targetId: 'sectionITextarea', tasks: ['reviewSectionI', 'draft', 'checkConsistency'] });
});

test('Settings setup text tells the user to begin in the helper tab', () => {
  assert.match(Panel.SETUP_LEAD, /set up GunnyBot first/);
  assert.match(Panel.SETUP_LEAD, /cannot move/);
});

test('one short notice, used in Settings and atop every answer', () => {
  assert.strictEqual(Panel.NOTICE, 'Advisory. GenAI.mil: CUI and PII authorized, not PHI. Synthetic data only.');
  const src = fs.readFileSync(path.join(root, 'js', 'gunnybot', 'panel.js'), 'utf8');
  assert.match(src, /class: 'assistant-notice', text: NOTICE/);
});

test('each field menu lists its own tasks under short names', () => {
  const names = (k) => Panel.PRESETS[k].tasks.map((t) => Panel.MENU_LABELS[t]);
  assert.deepStrictEqual(names('justification'), ['Proofread', 'Rewrite']);
  assert.deepStrictEqual(names('sectionB'), ['Proofread', 'Draft']);
  assert.deepStrictEqual(names('sectionC'), ['Proofread', 'Draft']);
  assert.deepStrictEqual(names('sectionI'), ['Review', 'Draft', 'Check consistency']);
});

test('the key is never stored and answers are plain text', () => {
  const src = fs.readFileSync(path.join(root, 'js', 'gunnybot', 'panel.js'), 'utf8');
  assert.ok(!/localStorage|sessionStorage|innerHTML|clipboard/.test(src.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')));
  assert.match(src, /output\.textContent = r\.text/);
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
  assert.match(print, /\.assistant-answer/);
  assert.match(print, /display:\s*none\s*!important/);
});

const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

const fullCtx = {
  meta: { occasionType: 'AN', marineRank: 'SSgt', fromDate: '2026-01-01', toDate: '2026-11-30', average: '4.21' },
  results: [
    { section: 'Leadership', trait: 'Setting the Example', grade: 'F', gradeNumber: 6, justification: 'Ran the range.' },
    { section: 'Mission Accomplishment', trait: 'Performance', grade: 'C', gradeNumber: 3, justification: 'Met standards.' }
  ],
  directed: ['Simultaneous report'],
  sectionB: '- Supervises 12 Marines.',
  sectionC: '- Cut inventory time by 20 percent.',
  sectionI: 'Simultaneous report. MRO is outstanding.',
  evaluatorName: 'CAPT REAL NAME',
  marineName: 'SGT REAL NAME'
};

test('consistency check sends marks, directed, Section B, C and I, never names', () => {
  const c = Panel.buildUserContent('checkConsistency', fullCtx);
  assert.match(c, /Occasion: AN/);
  assert.match(c, /FITREP average: 4\.21/);
  assert.match(c, /Setting the Example: grade F \(6\)\. Justification: Ran the range\./);
  assert.match(c, /Performance: grade C \(3\)/);
  assert.match(c, /Directed comments:\n- Simultaneous report/);
  assert.match(c, /Section B text:\n- Supervises 12 Marines\./);
  assert.match(c, /Section C text:\n- Cut inventory time/);
  assert.match(c, /Section I text:\nSimultaneous report\. MRO is outstanding\./);
  assert.ok(!c.includes('REAL NAME'));
  assert.match(Panel.buildUserContent('checkConsistency', { results: [], meta: {} }), /Section B text:\n\(none\)/);
});

test('new tasks exist and carry their MCO 1610.7B cites', () => {
  const cites = {
    checkConsistency: [/paragraph 7e/, /13b\(2\)/, /13b\(3\)/, /6c\(1\)\(c\)/, /verifiable, substantive/, /one-time accomplishment/],
    reviewSectionB: [/chapter 4 paragraph 5/, /distinctive mark/, /no addendum/],
    draftSectionB: [/chapter 4 paragraph 5/, /Use only the facts in the notes/],
    reviewSectionC: [/chapter 4 paragraph 6/, /awards, other commendatory/],
    draftSectionC: [/chapter 4 paragraph 6/, /selection board or court-martial/],
    draftSectionK: [/paragraph 15c\(5\)/, /Never state, infer or invent a comparative mark/]
  };
  Object.keys(cites).forEach((task) => {
    assert.ok(Prompts.ALLOWED_TASKS.includes(task), task);
    const p = Prompts.getSystemPrompt(task);
    cites[task].forEach((re) => assert.match(p, re, task));
    assert.match(p, /Write plain text only/);
  });
  assert.match(Prompts.getSystemPrompt('checkConsistency'), /advisory only/);
  assert.match(Prompts.getSystemPrompt('draftSectionK'), /Do not compute or invent the comparative assessment/);
});

test('Section K content carries the RO notes and names no one', () => {
  const c = Panel.buildUserContent('draftSectionK', Object.assign({}, fullCtx, { text: 'RO saw the MRO weekly.' }));
  assert.match(c, /Reviewing Officer notes:\nRO saw the MRO weekly\./);
  assert.ok(!c.includes('REAL NAME'));
  assert.strictEqual(Panel.PRESETS.reviewingOfficer, undefined);
});

test('Section B and C helpers send only what the RS typed', () => {
  assert.strictEqual(Panel.buildUserContent('draftSectionB', { text: 'ran motor pool' }), 'Rough notes from the Reporting Senior:\nran motor pool');
  assert.strictEqual(Panel.buildUserContent('reviewSectionC', { text: '- did x' }), 'Section C draft to review:\n- did x');
});

test('PRESETS mount the new panels on the right fields', () => {
  assert.deepStrictEqual(Panel.PRESETS.sectionB, { targetId: 'sectionBCTextB', tasks: ['reviewSectionB', 'draftSectionB'] });
  assert.deepStrictEqual(Panel.PRESETS.sectionC, { targetId: 'sectionBCTextC', tasks: ['reviewSectionC', 'draftSectionC'] });
  assert.strictEqual(Panel.PRESETS.review, undefined);
  assert.strictEqual(Panel.TASK_LABELS.checkConsistency, 'Check consistency with GunnyBot');
  assert.strictEqual(Panel.TASK_LABELS.draftSectionB, 'Draft Section B with GunnyBot');
  assert.strictEqual(Panel.TASK_LABELS.reviewSectionB, 'Proofread Section B');
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  // The page panels moved into the header menus; only the four field menus remain.
  assert.ok(!/data-assistant-panel="(start|review|reviewingOfficer)"/.test(html));
  ['justification', 'sectionI'].forEach((n) => assert.match(html, new RegExp('data-assistant-panel="' + n + '"')));
  assert.match(fs.readFileSync(path.join(root, 'js', 'sectionBC.js'), 'utf8'), /'data-assistant-panel', 'section' \+ section/);
});

test('prompt hygiene lines are present', () => {
  for (const task of ['draft', 'reviewSectionI']) {
    const p = Prompts.getSystemPrompt(task);
    assert.match(p, /superlative/i);
    assert.match(p, /Simultaneous report/);
  }
  assert.match(Prompts.getSystemPrompt('draft'), /Do not add superlatives/);
  assert.match(Prompts.getSystemPrompt('draft'), /begin Section I with "Simultaneous report"/);
  const rw = Prompts.getSystemPrompt('rewrite');
  assert.match(rw, /normal capitalization and no quotation marks/);
  assert.match(rw, /grade is F or G/);
  assert.match(rw, /verifiable, substantive/);
});

test('print rule hides every panel mount, including the new ones', () => {
  const css = fs.readFileSync(path.join(root, 'css', 'assistant-panel.css'), 'utf8');
  const print = css.slice(css.indexOf('@media print'));
  assert.match(print, /\[data-assistant-panel\][\s\S]*display:\s*none\s*!important/);
  // A generic attribute selector, so no per-preset rule is needed.
  assert.ok(!/data-assistant-panel="/.test(print));
});
