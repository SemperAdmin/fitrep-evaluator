const path = require('path');
const fs = require('fs');
const vm = require('vm');
const test = require('node:test');
const assert = require('node:assert');

function load(rel) {
  const file = path.join(__dirname, '..', rel);
  vm.runInThisContext(fs.readFileSync(file, 'utf8'), { filename: file });
}
load('js/directedCommentCatalog.js');
load('js/directedComments.js');

const spec = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'directed-comment-spec.json'), 'utf8')).directedComments;
const catalog = vm.runInThisContext('DIRECTED_COMMENT_CATALOG');
const defs = vm.runInThisContext('directedComments');
const run = code => vm.runInThisContext(code);

const PREFIX = /^Directed Comment\.? Sect (A, Item (?:\d{1,2}[a-h]?|\{item\})(?:-[a-h]| and \d[a-h]|\/\d+)?|[JK], Item \d|K)[ :]/;
const NO_PREFIX = ['simultaneous-report', 'remedial-promotion', 'school-disenrolled-prerequisites',
  'ro-chain-modified-unresolved-conflict', 'promotion-accelerated', 'body-comp-bia-incomplete', 'body-comp-legacy-superseded'];
const REMOVED_TITLES = /military education|security clearance|unsubstantiated|enlisted-to-officer|reenlistment|relief for cause/i;

test('catalog carries all 51 spec entries with source, order and adverse flag', () => {
  assert.strictEqual(catalog.length, spec.length);
  catalog.forEach((c, i) => {
    assert.strictEqual(c.id, spec[i].id);
    assert.ok(c.source && c.source.length > 5, 'source ' + c.id);
    assert.strictEqual(c.adverse, spec[i].adverse, 'adverse ' + c.id);
    assert.strictEqual(c.order, spec[i].order, 'order ' + c.id);
    assert.strictEqual(c.reference, spec[i].reference, 'reference ' + c.id);
  });
});

test('every directed comment has a valid prefix and item reference', () => {
  catalog.forEach(c => {
    if (NO_PREFIX.includes(c.id)) {
      assert.ok(c.prefixExempt, 'exempt flag ' + c.id);
      return;
    }
    assert.match(c.template, PREFIX, c.id);
    assert.match(c.reference, /^(Item \d|Section [JK])/, c.id);
  });
  // Item 8d-f body composition keeps the MARADMIN 066/26 3.g.4 form as printed.
  assert.ok(catalog.find(c => c.id === 'body-comp-exemption-waiver').template.startsWith('Directed Comment Sect A, Item 8d-f:'));
  assert.ok(!catalog.some(c => /Section A, Item|Directed Comment:/.test(c.template)), 'old prefix form gone');
});

test('item references name only items that exist in Section A', () => {
  const valid = /Item (3[abc]|4|5[abc]|6[abc]|7[abc]?|8[a-h]|10|11)\b/;
  catalog.filter(c => /^Item/.test(c.reference)).forEach(c => assert.match(c.reference, valid, c.id));
  assert.ok(!catalog.some(c => /Item (6[d-g]|8[ij])\b/.test(c.template)), 'nonexistent items');
});

test('prescribed wording matches the spec verbatim', () => {
  catalog.filter(c => c.requiredWording).forEach(c => {
    if (c.fields.length === 0) {
      assert.ok(c.template.endsWith(c.requiredWording) || c.template === c.requiredWording, c.id);
    }
  });
  assert.strictEqual(catalog.find(c => c.id === 'promotion-not-recommended-any-time').requiredWording,
    'I recommend that the MRO not be considered for promotion at any time.');
  assert.strictEqual(catalog.find(c => c.id === 'simultaneous-report').template, 'Simultaneous report');
  catalog.forEach(c => {
    const s = spec.find(x => x.id === c.id);
    assert.strictEqual(c.requiredWording, s.requiredWording, c.id);
    // Only the C150 template differs: a repeated placeholder is written once.
    if (c.id !== 'pft-cft-c150-remedial') assert.strictEqual(c.template, s.template, c.id);
  });
});

test('entries with no basis in the order are gone', () => {
  catalog.forEach(c => assert.ok(!REMOVED_TITLES.test(c.title), c.title));
  ['military_education', 'security_clearance', 'allegations_unsubstantiated', 'enlisted_to_officer',
    'reenlistment', 'relief_for_cause'].forEach(k => assert.strictEqual(defs[k], undefined, k));
});

test('placeholders are unique per template (GunnyBot fills one occurrence)', () => {
  catalog.forEach(c => c.fields.forEach(f => {
    assert.strictEqual(c.template.split('{' + f.key + '}').length, 2, c.id + ' ' + f.key);
  }));
});

test('Section I order puts the Simultaneous report first and accelerated promotion last', () => {
  run("selectedDirectedComments = ['promotion-accelerated', 'body-comp-bcp-assigned', 'occasion-dc-reason', 'simultaneous-report', 'derogatory-material']; directedCommentsData = {};");
  const keys = run('sortDirectedKeys(selectedDirectedComments)');
  assert.deepStrictEqual(keys, ['simultaneous-report', 'occasion-dc-reason', 'derogatory-material', 'body-comp-bcp-assigned', 'promotion-accelerated']);
  const items = run('getOrderedDirectedComments()');
  assert.strictEqual(items[0].text, 'Simultaneous report');
  assert.strictEqual(items[0].leading, true);
  assert.strictEqual(items[items.length - 1].key, 'promotion-accelerated');
  assert.ok(run('generateDirectedCommentsText()').startsWith('Simultaneous report\n\n'));
});

test('Section I scaffold puts leading comments before the mandatory comments', () => {
  load('js/sectionI.js');
  const results = { D_a: { section: 'Mission Accomplishment', trait: 'Proficiency', gradeNumber: 4, justification: 'Ran the live fire range for the battalion.' } };
  const text = run('buildSectionIScaffold')(results, run('getOrderedDirectedComments()'));
  const sim = text.indexOf('Simultaneous report');
  assert.strictEqual(sim, 0);
  assert.ok(text.indexOf('Ran the live fire range for the battalion.') > sim);
});

test('fields fill in; blanks show the field label', () => {
  run("selectedDirectedComments = ['commendatory-material']; directedCommentsData = {};");
  assert.strictEqual(run('generateDirectedCommentsText()'), 'Directed Comment. Sect A, Item 6a: [Nature of the commendatory material]');
  run("directedCommentsData = {'commendatory-material': {description: 'Certificate of Commendation presented.'}};");
  assert.strictEqual(run('generateDirectedCommentsText()'), 'Directed Comment. Sect A, Item 6a: Certificate of Commendation presented.');
});

test('body composition cases per MARADMIN 066/26 para 3.g', () => {
  const by = id => catalog.find(c => c.id === id);
  assert.match(by('body-comp-within-standards').template, /^Directed Comment\. Sect A, Item 8e: The MRO's current body composition evaluation is within standards\.$/);
  assert.match(by('body-comp-exceeds-whtr-within-bf').template, /^Directed Comment\. Sect A, Item 8f: .*within standards\.$/);
  assert.strictEqual(by('body-comp-not-within-standards').adverse, true);
  assert.match(by('body-comp-not-within-standards').template, /Item 8e and 8f: .*MRO is not within body composition standards\.$/);
  assert.strictEqual(by('body-comp-bcp-waiver').adverse, false);
  assert.match(by('body-comp-bcp-waiver').template, /outside of standards but has been granted a waiver\.$/);
  assert.strictEqual(by('body-comp-bcp-assigned').adverse, true);
  assert.strictEqual(by('body-comp-bia-incomplete').selectable, false);
  assert.strictEqual(by('body-comp-legacy-superseded').selectable, false);
  assert.strictEqual(by('body-comp-within-standards').adverse, false);
});

test('RO-authored comments stay in the catalog data but never reach the RS picker table', () => {
  const ro = catalog.filter(c => c.author === 'RO');
  assert.strictEqual(ro.length, 7);
  ['ro-do-not-concur', 'ro-insufficient-observation', 'ro-mro-refuses-sign-section-k'].forEach(id => {
    assert.ok(ro.some(c => c.id === id), id);
    assert.strictEqual(defs[id], undefined, id);
  });
  assert.strictEqual(Object.keys(defs).length, catalog.length - ro.length);
  assert.ok(Object.values(defs).every(d => d.author !== 'RO'));
  assert.ok(!Object.values(defs).some(d => /^RO comment:/.test(d.title)));
  assert.strictEqual(catalog.filter(c => c.adverse).length, 16);
});

test('picker is a plain list: title and description only, no group headings, cites or wording', () => {
  assert.strictEqual(typeof run('typeof groupDirectedComments'), 'string');
  assert.strictEqual(run('typeof groupDirectedComments'), 'undefined');
  const mk = tag => ({ tag, className: '', textContent: '', children: [], attrs: {},
    appendChild(c) { this.children.push(c); return c; }, setAttribute(k, v) { this.attrs[k] = v; },
    addEventListener() {}, set innerHTML(v) { this.children = []; }, get innerHTML() { return ''; } });
  const grid = mk('div');
  const sel = mk('div'); sel.classList = { remove() {}, add() {} };
  global.document = { getElementById: id => (id === 'directedCommentsGrid' ? grid : id === 'selectedCommentsSection' ? sel : mk('div')), createElement: mk };
  run("selectedDirectedComments = []; directedCommentsData = {};");
  run('renderDirectedCommentsGrid')();
  assert.strictEqual(grid.children.length, 44);
  assert.ok(!grid.children.some(c => /^RO comment:/.test(c.children[0].textContent)), 'no RO comments in the picker');
  assert.ok(grid.children.every(c => c.tag === 'div' && /directed-comment-item/.test(c.className)), 'no group headings');
  const texts = grid.children.map(c => c.children.map(k => k.textContent).join(' | ')).join(' ; ');
  const hit = texts.match(/.{0,30}(Source:|ch\.\d para|md:\d).{0,20}/);
  assert.ok(!hit, 'no source or cite lines: ' + (hit && hit[0]));
  assert.ok(!/Directed Comment\. Sect A/.test(texts), 'no prescribed wording preview');
  assert.strictEqual(grid.children[0].children[0].textContent, 'Simultaneous report');
  assert.ok(grid.children.every(c => c.children[0].className === 'comment-title'));
  // The prefix and reference still apply when the text is built.
  run("selectedDirectedComments = ['occasion-dc-reason']; directedCommentsData = { 'occasion-dc-reason': { reason: 'x' } };");
  assert.strictEqual(run('getOrderedDirectedComments')()[0].text, 'Directed Comment. Sect A, Item 3a: x');
});

test('adverse findings read the catalog flag', () => {
  load('js/utils.js');
  global.evaluationResults = {};
  global.evaluationMeta = {};
  run("selectedDirectedComments = ['promotion-not-recommended-contemporaries']");
  const f = global.getAdverseFindings();
  assert.strictEqual(f.isAdverse, true);
  assert.match(f.reasons[0], /Not recommended for promotion with contemporaries/);
  run("selectedDirectedComments = ['body-comp-within-standards']");
  assert.strictEqual(global.getAdverseFindings().isAdverse, false);
});
