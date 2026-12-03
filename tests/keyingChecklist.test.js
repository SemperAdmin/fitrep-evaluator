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

test('checklist lists D-H, I and directed comments in form order', () => {
  const meta = { sectionB: '- stale', sectionC: '- stale', sectionIComments: 'Narrative.', sectionHApplies: true };
  const cl = run('buildKeyingChecklist')(meta, results, [{ text: 'Simultaneous report' }, { text: 'Directed Comment. Sect A, Item 6a: x' }]);
  assert.deepStrictEqual(cl.rows.map(r => r.key), ['D', 'E', 'F', 'G', 'H', 'I', 'DC']);
  assert.deepStrictEqual(cl.rows[0].lines, ['Proficiency: D']);
  assert.strictEqual(cl.rows[6].lines[0], '1. Simultaneous report');
  assert.ok(cl.notInTool.some(n => /Section A items/.test(n)));
  ['Section J', 'Section K', 'Section L', 'Reviewing Officer'].forEach(t => assert.ok(cl.notInTool.some(n => n.includes(t)), t));
});

test('Section H is N/O when the MRO is not a reporting official', () => {
  const cl = run('buildKeyingChecklist')({ sectionHApplies: false }, results, []);
  const h = cl.rows.find(r => r.key === 'H');
  assert.deepStrictEqual(h.lines, ['N/O']);
  assert.strictEqual(cl.rows.find(r => r.key === 'B'), undefined);
  assert.strictEqual(cl.rows.find(r => r.key === 'C'), undefined);
});

test('text export starts with the keying checklist, before the trait list', () => {
  global.evaluationResults = results;
  global.evaluationMeta = { marineName: 'Test', fromDate: '2026-01-01', toDate: '2026-06-01', evaluatorName: 'RS', sectionIComments: 'Narrative.', sectionHApplies: true };
  run("selectedDirectedComments = []; directedCommentsData = {}; directedComments = {};");
  const text = global.buildExportText();
  const at = s => text.indexOf(s);
  assert.ok(at('KEYING CHECKLIST') > at('Reporting Senior:'));
  assert.ok(at('KEYING CHECKLIST') < at('FITREP Average:'));
  assert.ok(at('Section B - Billet Description') === -1 && at('Section C - Billet Accomplishments') === -1);
  assert.ok(at('KEYING CHECKLIST') < at('Section D'));
  assert.ok(at('Section G') < at('Section H'));
  assert.ok(at('Section H') < at('Section I - Comments'));
  assert.ok(at('Not in this tool') < at('TRAIT EVALUATIONS'));
});
