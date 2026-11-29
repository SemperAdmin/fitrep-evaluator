const path = require('path');
const fs = require('fs');
const vm = require('vm');
const test = require('node:test');
const assert = require('node:assert');

function load(rel) {
  const file = path.join(__dirname, '..', rel);
  vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file });
}
load('js/sectionI.js');
load('js/sectionBC.js');
load('js/keyingChecklist.js');
load('js/utils.js');
const run = code => vm.runInThisContext(code);

const results = {
  D_proficiency: { section: 'Mission Accomplishment', trait: 'Proficiency', grade: 'D', gradeNumber: 4, justification: 'a' },
  E_courage: { section: 'Individual Character', trait: 'Courage', grade: 'C', gradeNumber: 3, justification: 'b' },
  F_setting: { section: 'Leadership', trait: 'Setting the Example', grade: 'E', gradeNumber: 5, justification: 'c' },
  G_decisions: { section: 'Intellect and Wisdom', trait: 'Decision Making', grade: 'D', gradeNumber: 4, justification: 'd' },
  H_evals: { section: 'Fulfillment of Evaluation Responsibilities', trait: 'Evaluations', grade: 'B', gradeNumber: 2, justification: 'e' }
};

test('Section B and C text is stored on evaluationMeta', () => {
  global.evaluationMeta = {};
  // renderSectionBCAdvisory finds no DOM node and returns quietly.
  run("document = { getElementById: () => null }");
  run('updateSectionBC')('B', '- Leads the supply section');
  run('updateSectionBC')('C', '- Completed the audit');
  assert.strictEqual(global.evaluationMeta.sectionB, '- Leads the supply section');
  assert.strictEqual(global.evaluationMeta.sectionC, '- Completed the audit');
  assert.strictEqual(global.evaluationMeta.sectionA, undefined, 'no Section A storage');
});

test('Section B/C advisories are advisory and cite the order', () => {
  const check = run('checkSectionBC');
  assert.deepStrictEqual(check('B', '- Leads the supply section', {}), []);
  assert.ok(check('B', 'Leads the supply section', {}).some(m => /distinctive mark/.test(m.message)));
  assert.ok(check('C', '- Received a medal for the audit', {}).some(m => /awards/.test(m.message)));
  assert.ok(check('C', '- THE BEST WORK', {}).length > 0);
  assert.ok(check('B', '', { marineRank: 'Col' }).some(m => /addendum/.test(m.message)));
});

test('checklist lists B, C, D-H, I and directed comments in form order', () => {
  const meta = { sectionB: '- Billet', sectionC: '- Result', sectionIComments: 'Narrative.', sectionHApplies: true };
  const cl = run('buildKeyingChecklist')(meta, results, [{ text: 'Simultaneous report' }, { text: 'Directed Comment. Sect A, Item 6a: x' }]);
  assert.deepStrictEqual(cl.rows.map(r => r.key), ['B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'DC']);
  assert.deepStrictEqual(cl.rows[0].lines, ['- Billet']);
  assert.deepStrictEqual(cl.rows[2].lines, ['Proficiency: D']);
  assert.strictEqual(cl.rows[8].lines[0], '1. Simultaneous report');
  assert.ok(cl.notInTool.some(n => /Section A items/.test(n)));
  ['Section J', 'Section K', 'Section L', 'Reviewing Officer'].forEach(t => assert.ok(cl.notInTool.some(n => n.includes(t)), t));
});

test('Section H is N/O when the MRO is not a reporting official', () => {
  const cl = run('buildKeyingChecklist')({ sectionHApplies: false }, results, []);
  const h = cl.rows.find(r => r.key === 'H');
  assert.deepStrictEqual(h.lines, ['N/O']);
  assert.deepStrictEqual(cl.rows.find(r => r.key === 'B').lines, ['(blank)']);
});

test('text export starts with the keying checklist, before the trait list', () => {
  global.evaluationResults = results;
  global.evaluationMeta = { marineName: 'Test', fromDate: '2026-01-01', toDate: '2026-06-01', evaluatorName: 'RS', sectionB: '- Billet', sectionIComments: 'Narrative.', sectionHApplies: true };
  run("selectedDirectedComments = []; directedCommentsData = {}; directedComments = {};");
  const text = global.buildExportText();
  const at = s => text.indexOf(s);
  assert.ok(at('KEYING CHECKLIST') > at('Reporting Senior:'));
  assert.ok(at('KEYING CHECKLIST') < at('FITREP Average:'));
  assert.ok(at('Section B - Billet Description') < at('Section C - Billet Accomplishments'));
  assert.ok(at('Section C - Billet Accomplishments') < at('Section D'));
  assert.ok(at('Section G') < at('Section H'));
  assert.ok(at('Section H') < at('Section I - Comments'));
  assert.ok(at('Not in this tool') < at('TRAIT EVALUATIONS'));
});
