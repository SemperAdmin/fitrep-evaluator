'use strict';

// The header menus (js/headerMenus.js) and the page that hosts them: the
// menu structure, what moved out of the page, and the mobile and print rules.

const test = require('node:test');
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(root, ...p), 'utf8');
const html = read('index.html');
const menuSrc = read('js', 'headerMenus.js');
const Menus = require('../js/headerMenus.js');

function items(defId) {
  const def = Menus.menuDefs().find((d) => d.id === defId);
  assert.ok(def, defId);
  return def.getItems();
}
const labels = (list) => list.filter((i) => i.label).map((i) => i.label + (i.ellipsis ? '...' : ''));
const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');

test('the header has File, GunnyBot, Export and Help menus, in that order, plus Settings', () => {
  assert.deepStrictEqual(Menus.menuDefs().map((d) => d.label), ['File', 'GunnyBot', 'Export', 'Help']);
  assert.match(html, /<nav class="header-menus" id="headerMenus"/);
  assert.match(menuSrc, /id = 'settingsButton'/);
  assert.match(menuSrc, /aria-haspopup', 'menu'/);
  assert.match(menuSrc, /role', 'menuitem'/);
  assert.match(menuSrc, /aria-expanded/);
});

test('File menu: caption, Load, Download, a separator, then a destructive Start over', () => {
  const list = items('file');
  assert.strictEqual(list[0].caption, 'Working evaluation');
  assert.deepStrictEqual(labels(list), ['Resume saved evaluation', 'Load from file...', 'Download my work (.json)', 'Start over']);
  const sep = list.findIndex((i) => i.sep);
  assert.ok(sep > 0);
  const over = list.find((i) => i.label === 'Start over');
  assert.strictEqual(over.destructive, true);
  assert.ok(list.indexOf(over) > sep);
  // Resume appears only when a draft is waiting; none is, in Node.
  assert.strictEqual(list.find((i) => i.label === 'Resume saved evaluation').hidden, true);
});

// GENAI_ENABLED=true path: the GunnyBot panel is loaded (POA&M 05 keeps it
// in source; the deployed build cuts this path, see genaiBuild.test.js).
function withPanel(fn) {
  const had = Object.prototype.hasOwnProperty.call(global, 'window');
  const prev = global.window;
  global.window = { FitrepAssistantPanel: { openConsistencyDialog() {}, openSectionKDialog() {} } };
  try { return fn(); } finally { if (had) global.window = prev; else delete global.window; }
}

test('GunnyBot menu (GENAI_ENABLED build, panel loaded): setup, consistency (needs results), RO Section K', () => {
  withPanel(() => {
    assert.deepStrictEqual(labels(items('gunnybot')), ['Set up GunnyBot...', 'Check consistency', 'RO: draft Section K...']);
    const cc = items('gunnybot').find((i) => i.label === 'Check consistency');
    assert.strictEqual(cc.disabled, true);
    assert.match(cc.title, /results/);
  });
});

test('GunnyBot menu without the panel (default build): a notice only, no items to run', () => {
  const def = Menus.menuDefs().find((d) => d.id === 'gunnybot');
  assert.strictEqual(def.label, 'GunnyBot');
  assert.strictEqual(typeof def.notice, 'function');
  assert.strictEqual(def.getItems, undefined);
  assert.match(menuSrc, /role', isNotice \? 'dialog' : 'menu'/);
});

test('Export menu: Print, Copy, Download text, Keying checklist; disabled with a reason until results exist', () => {
  assert.deepStrictEqual(labels(items('export')), ['Print', 'Copy', 'Download text (.txt)', 'Keying checklist']);
  const def = Menus.menuDefs().find((d) => d.id === 'export');
  assert.match(def.disabledReason(), /Available once your evaluation has results/);
});

test('Help menu: how it works, a video flyout, Feedback in a new tab, then the legal documents', () => {
  const list = items('help');
  assert.deepStrictEqual(labels(list), ['How it works', 'Video instructions', 'Feedback...', 'Privacy', 'Terms', 'Disclaimer']);
  assert.strictEqual(list.find((i) => i.id === 'feedback').external, true);
  assert.match(list.find((i) => i.id === 'feedback').href, /^https:\/\/forms\.osi\.apps\.mil\//);
});

test('Video instructions flyout: two series, every video a new-tab link to MCELE', () => {
  const videos = items('help').find((i) => i.id === 'videos');
  assert.ok(!videos.href && !videos.run, 'the parent only opens the flyout');
  assert.deepStrictEqual(videos.items.filter((v) => v.caption).map((v) => v.caption),
    ['Using the FitRep Evaluator', 'FITREP fundamentals']);
  const links = videos.items.filter((v) => v.label);
  assert.strictEqual(links.length, 14);
  assert.strictEqual(links[0].label, 'What It Is and What It Is Not');
  assert.ok(links.some((v) => v.label === 'Marking Philosophy'));
  links.forEach((v) => {
    assert.strictEqual(v.external, true, v.label);
    assert.match(v.href, /^https:\/\/portal\.mcele\.usmc\.mil\/content\/mcele-portal\/en\/media\/detail\.html\?Id=[0-9A-F]{12}$/, v.label);
  });
  const hrefs = links.map((v) => v.href);
  assert.strictEqual(new Set(hrefs).size, hrefs.length, 'no video listed twice');
});

test('the flyout is a nested menu with its own keys', () => {
  assert.match(menuSrc, /'ArrowRight'/);
  assert.match(menuSrc, /'ArrowLeft'/);
  assert.match(menuSrc, /hm-sub/);
  const css = read('css', 'header-menus.css');
  assert.match(css, /\.hm-sub-chevron/);
});

test('the page no longer carries what moved into the menus', () => {
  assert.ok(!/feedback-floating-btn/.test(html), 'floating Feedback button');
  assert.ok(!/id="helpButton"/.test(html) && !/id="themeToggle"/.test(html), 'old info row');
  assert.ok(!/data-draft-tools/.test(html), 'draft tool blocks');
  assert.ok(!/data-action="(print|export-copy|export-download|reset-evaluation)"/.test(html), 'summary export buttons');
  assert.ok(!/data-assistant-panel="(start|review|reviewingOfficer)"/.test(html), 'GunnyBot page panels');
  assert.match(html, /Use Export &#9662; to print, copy or download/);
  assert.match(html, /data-resume-strip/);
});

test('the main page keeps title, one line, Begin and the resume strip', () => {
  const card = html.slice(html.indexOf('id="modeSelectionCard"'), html.indexOf('<!-- PoC: What'));
  assert.match(card, /profile-title/);
  assert.match(card, /profile-description/);
  assert.match(card, /data-action="start-standalone"/);
  assert.match(card, /data-resume-strip/);
  assert.ok(!/Synthetic data only/i.test(card), 'duplicate synthetic-data note');
  const setup = html.slice(html.indexOf('id="setupCard"'), html.indexOf('id="howItWorksCard"'));
  assert.ok(!/Synthetic data only/i.test(setup), 'duplicate synthetic-data note in setup');
});

test('scripts load in an order that works: settings first, menus before GunnyBot', () => {
  const at = (s) => html.indexOf('src="js/' + s + '"');
  assert.ok(at('config.js') < at('settings.js'));
  assert.ok(at('headerMenus.js') > at('app.js'));
  assert.ok(at('headerMenus.js') < at('gunnybot/panel.js'));
  assert.ok(html.indexOf('css/header-menus.css') > 0);
});

test('mobile: labels hide and targets are 44px below 640px', () => {
  const css = read('css', 'header-menus.css');
  const mobile = css.slice(css.indexOf('@media (max-width: 640px)'));
  assert.match(mobile, /hm-label--hide-sm\s*\{\s*display:\s*none/);
  assert.match(mobile, /min-height:\s*44px/);
  assert.match(mobile, /min-width:\s*44px/);
  assert.match(css, /overflow-x:\s*auto/); // the header row scrolls rather than overflows
});

test('nothing from the menus prints', () => {
  const css = read('css', 'header-menus.css');
  const print = css.slice(css.indexOf('@media print'));
  ['.hm-overlay', '.hm-list', '.header-menus'].forEach((s) => assert.ok(print.includes(s), s));
  assert.match(print, /display:\s*none\s*!important/);
});

test('the menu component is accessible: roving focus, Esc, outside click, one open at a time', () => {
  ['ArrowDown', 'ArrowUp', 'Home', 'End', 'Escape'].forEach((k) => assert.ok(menuSrc.includes("'" + k + "'"), k));
  assert.match(menuSrc, /pointerdown/);
  assert.match(menuSrc, /openMenu\.close\(false\)/);
  assert.match(menuSrc, /aria-modal/);
  assert.match(menuSrc, /'tablist'/);
  assert.ok(!/innerHTML/.test(stripComments(menuSrc)));
});

test('the old theme toggle and Dark button are gone; dark mode lives in Settings', () => {
  assert.ok(!/toggle-theme/.test(read('js', 'eventWiring.js')));
  assert.ok(!/function toggleTheme/.test(read('js', 'app.js')));
  assert.match(menuSrc, /Dark mode/);
});
