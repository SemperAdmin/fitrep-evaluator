/**
 * Assistant panel. Optional GenAI.mil help in two places: the justification
 * dialog (Proofread, Rewrite justification) and the Section I card
 * (Proofread, Draft Section I). Governed by CHARTER-AMENDMENT-001.md.
 *
 * Off loopback the panel shows how to set up the local helper and does
 * nothing else. On loopback it holds the user's key in memory only, screens
 * every outbound text, shows the answer as
 * plain text, and puts it in the field only when the user clicks Insert.
 *
 * No storage, no clipboard writes (charter 4.c and 4.e), no innerHTML.
 * Load order: config.js, keyring.js, localHost.js, securityScan.js,
 * prompts.js, client.js, then this file.
 */
/* global module, require, selectedDirectedComments, directedCommentsData, directedComments */
(function () {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;
  const Keyring = isNode ? require('./keyring.js') : window.FitrepKeyring;
  const LocalHost = isNode ? require('./localHost.js') : window.FitrepLocalHost;
  const Scan = isNode ? require('./securityScan.js') : window.FitrepScan;
  const Prompts = isNode ? require('./prompts.js') : window.FitrepPrompts;
  const Client = isNode ? require('./client.js') : window.FitrepAssistant;

  const NOTICE =
    'Synthetic data only, under this tool\'s charter. Do not enter real names, IDs or PHI. ' +
    '(GenAI.mil itself is authorized for CUI and PII, not PHI.)';

  const START_READY =
    'Set your key here before you start, or later in either GunnyBot panel. The same key works in the ' +
    'justification dialog (Proofread, Rewrite) and on the Section I card (Proofread, Draft) for as long as this tab stays open.';
  const NEED_KEY =
    'No GenAI.mil key in this tab. Set it in the GunnyBot panel on the main page before you start an evaluation.';
  const START_SETUP_LEAD =
    'Using GunnyBot? Set it up before you start. Your evaluation lives only in this tab and cannot move ' +
    'to the helper tab later, so start the evaluation in the helper tab.';
  const LATE_SETUP_LEAD =
    'GunnyBot works only in the helper tab. This evaluation stays in this tab, so using GunnyBot now means ' +
    'starting over there. Next time, set it up from the start page first.';

  const TASK_LABELS = {
    proofread: 'Proofread with GunnyBot',
    reviewSectionI: 'Proofread with GunnyBot',
    rewrite: 'Rewrite with GunnyBot',
    draft: 'Draft Section I with GunnyBot',
    checkConsistency: 'Check consistency with GunnyBot',
    reviewSectionB: 'Proofread Section B',
    draftSectionB: 'Draft Section B with GunnyBot',
    reviewSectionC: 'Proofread Section C',
    draftSectionC: 'Draft Section C with GunnyBot',
    draftSectionK: 'RO: draft Section K comments with GunnyBot'
  };

  // Tasks whose answer can be put in a field. The rest are advisory text.
  const INSERT_TASKS = ['rewrite', 'draft', 'draftSectionB', 'draftSectionC'];
  // Tasks that send the whole evaluation.
  const EVALUATION_TASKS = ['draft', 'reviewSectionI', 'checkConsistency', 'draftSectionK'];

  const K_NOTE =
    'Optional, for the Reviewing Officer. This tool is built for the Reporting Senior\'s grading, so Section K is outside its ' +
    'main scope. Type your own notes below; they are sent for this one request, not stored. The comparative assessment ' +
    '(item 3) is yours alone and is never computed or suggested here. There is no field to insert into: select the ' +
    'answer and copy it yourself.';

  // Where each panel sits, which field Insert writes to, and its tasks.
  const PRESETS = {
    start: { targetId: null, tasks: [] },
    justification: { targetId: 'justificationText', tasks: ['proofread', 'rewrite'] },
    sectionI: { targetId: 'sectionITextarea', tasks: ['reviewSectionI', 'draft', 'checkConsistency'] },
    sectionB: { targetId: 'sectionBCTextB', tasks: ['reviewSectionB', 'draftSectionB'] },
    sectionC: { targetId: 'sectionBCTextC', tasks: ['reviewSectionC', 'draftSectionC'] },
    review: { targetId: null, tasks: ['checkConsistency'] },
    reviewingOfficer: { targetId: null, tasks: ['draftSectionK'], notes: true }
  };

  // Shared by every panel on the page: a key or model set in one panel shows
  // in the others, so a user who sets GunnyBot up on the start page finds it
  // ready in the justification dialog and on Section I.
  const shared = { model: Client.DEFAULT_MODEL, models: [Client.DEFAULT_MODEL] };
  const listeners = [];
  function notifyAll() { listeners.forEach(function (f) { f(); }); }

  /**
   * Fill a directed-comment template with the user's entries.
   * @param {object} def One entry of the directedComments table.
   * @param {object} data What the user entered for it.
   * @returns {string} The comment text, with {placeholders} left for blanks.
   */
  function renderDirectedComment(def, data) {
    const values = data || {};
    let template = def.template;
    let fields = def.fields || [];
    if (def.type === 'dynamic') {
      const option = values.selectedOption && def.options ? def.options[values.selectedOption] : null;
      if (!option) return def.preview || def.title || '';
      template = option.template;
      fields = option.fields || [];
    }
    fields.forEach(function (f) {
      template = template.replace('{' + f.key + '}', values[f.key] || '{' + f.key + '}');
    });
    return template;
  }

  /**
   * Build the text sent as the user message. Never reads the evaluator name.
   * @param {string} task proofread, rewrite or draft.
   * @param {{text?: string, trait?: object, results?: object[], directed?: string[]}} ctx
   *   What the page knows.
   * @returns {string} The user message.
   */
  function buildUserContent(task, ctx) {
    if (task === 'rewrite') {
      const t = ctx.trait || {};
      return 'Trait: ' + (t.section || '') + ' - ' + (t.trait || '') + '\n' +
        'Grade: ' + (t.grade || '') + ' (grade ' + (t.gradeNumber || '') + ' of the A to G scale)\n\n' +
        'Justification to rewrite:\n' + (ctx.text || '');
    }
    if (task === 'draftSectionB' || task === 'draftSectionC') {
      return 'Rough notes from the Reporting Senior:\n' + (ctx.text || '');
    }
    if (task === 'reviewSectionB' || task === 'reviewSectionC') {
      return 'Section ' + (task === 'reviewSectionB' ? 'B' : 'C') + ' draft to review:\n' + (ctx.text || '');
    }
    if (EVALUATION_TASKS.indexOf(task) !== -1) {
      const m = ctx.meta || {};
      const head = [];
      if (m.occasionType) head.push('Occasion: ' + m.occasionType);
      if (m.marineRank) head.push('Grade (rank) of the MRO: ' + m.marineRank);
      if (m.fromDate || m.toDate) head.push('Reporting period: ' + (m.fromDate || '?') + ' to ' + (m.toDate || '?'));
      if (m.average) head.push('FITREP average: ' + m.average);
      const lines = (ctx.results || []).map(function (r) {
        return '- ' + r.section + ' - ' + r.trait + ': grade ' + r.grade +
          ' (' + r.gradeNumber + '). Justification: ' + r.justification;
      });
      const directed = ctx.directed || [];
      const parts = [
        'Report:\n' + (head.length > 0 ? head.join('\n') : '(not given)'),
        'Attribute marks and justifications:\n' + (lines.length > 0 ? lines.join('\n') : '(none yet)')
      ];
      if (directed.length > 0) parts.push('Directed comments:\n' + directed.map(function (d) { return '- ' + d; }).join('\n'));
      if (task === 'reviewSectionI') parts.push('Section I draft to review:\n' + (ctx.text || ''));
      else if (task === 'draft' && ctx.text) parts.push('Existing Section I text to improve:\n' + ctx.text);
      if (task === 'checkConsistency') {
        parts.push('Section B text:\n' + (ctx.sectionB || '(none)'));
        parts.push('Section C text:\n' + (ctx.sectionC || '(none)'));
        parts.push('Section I text:\n' + (ctx.sectionI || '(none)'));
      }
      if (task === 'draftSectionK') parts.push('Reviewing Officer notes:\n' + (ctx.text || ''));
      return parts.join('\n\n');
    }
    return ctx.text || '';
  }

  /**
   * Build the chat messages for a task.
   * @param {string} task proofread, rewrite or draft.
   * @param {string} userContent The text from buildUserContent.
   * @returns {Array<{role: string, content: string}>} System then user.
   */
  function buildMessages(task, userContent) {
    return [
      { role: 'system', content: Prompts.getSystemPrompt(task) },
      { role: 'user', content: userContent }
    ];
  }

  // ---- Page context (browser only) ------------------------------------

  function pageDirected() {
    if (typeof selectedDirectedComments === 'undefined' || typeof directedComments === 'undefined') return [];
    return selectedDirectedComments
      .filter(function (k) { return directedComments[k]; })
      .map(function (k) { return renderDirectedComment(directedComments[k], directedCommentsData[k]); });
  }

  function pageContext(task, targetEl) {
    const ctx = { text: targetEl ? targetEl.value.trim() : '' };
    if (task === 'rewrite') {
      const pending = window.Evaluation && window.Evaluation.state.pendingEvaluation;
      if (pending && pending.trait) {
        ctx.trait = {
          section: pending.trait.sectionTitle,
          trait: pending.trait.name,
          grade: pending.grade,
          gradeNumber: pending.gradeNumber
        };
      }
    } else if (EVALUATION_TASKS.indexOf(task) !== -1) {
      const results = window.evaluationResults || {};
      ctx.results = Object.keys(results).map(function (k) { return results[k]; });
      ctx.directed = pageDirected();
      // Report facts only. The Marine name and evaluator name are never sent.
      const meta = window.evaluationMeta || {};
      let average = '';
      try { if (typeof calculateFitrepAverage === 'function') average = String(calculateFitrepAverage()); } catch (_) { average = ''; }
      ctx.meta = {
        occasionType: meta.occasionType || '',
        marineRank: meta.marineRank || '',
        fromDate: meta.fromDate || '',
        toDate: meta.toDate || '',
        average: average
      };
      if (task === 'checkConsistency') {
        ctx.sectionB = String(meta.sectionB || '').trim();
        ctx.sectionC = String(meta.sectionC || '').trim();
        // The Section I box is the live text while that card is open; after
        // the card closes, the saved text is.
        const box = document.getElementById('sectionITextarea');
        const live = box && box.offsetParent !== null ? box.value.trim() : '';
        ctx.sectionI = live || String(meta.sectionIComments || '').trim();
      }
    }
    return ctx;
  }

  // ---- DOM ------------------------------------------------------------

  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') node.textContent = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { node.appendChild(c); });
    return node;
  }

  function button(text, onClick) {
    const b = el('button', { type: 'button', class: 'assistant-btn', text: text });
    b.addEventListener('click', onClick);
    return b;
  }

  function link(text, href, extra) {
    return el('a', Object.assign({ class: 'assistant-link', href: href, text: text }, extra || {}));
  }

  function selectNodeText(node) {
    const range = document.createRange();
    range.selectNodeContents(node);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  }

  // Setup steps, shown off loopback. Port of ask-portal-setup.tsx from the
  // Semper Admin Portal. The charter bans clipboard writes, so the PowerShell
  // command is selected for the user to copy with Ctrl+C, not copied for them.
  function buildSetup(lead) {
    const script = LocalHost.HOST_SCRIPT_NAME;
    const pre = el('pre', { class: 'assistant-pre', 'aria-label': 'PowerShell command', text: LocalHost.HOST_LAUNCH_COMMAND });
    const advanced = el('details', {}, [
      el('summary', { text: 'Advanced: start it from PowerShell instead' }),
      el('p', { text: 'Open PowerShell from the Start menu, paste this command, and press Enter.' }),
      pre,
      button('Select command', function () { selectNodeText(pre); }),
      el('p', { text: 'Select it, then press Ctrl+C to copy. Saved the file somewhere else? Change the path at the end of the command.' })
    ]);
    const steps = el('ol', { class: 'assistant-steps' }, [
      el('li', {}, [
        el('p', { text: 'Download the helper and save it in your Downloads folder.' }),
        link('Download ' + script, LocalHost.hostDownloadHref(script), { download: script }),
        document.createTextNode(' '),
        link('Open ' + script + ' in a new tab', LocalHost.HOST_SCRIPT_PUBLIC_URL, { target: '_blank', rel: 'noopener noreferrer' }),
        el('p', { text: 'If the browser says the file is not commonly downloaded, choose Keep. If the download does not start, use Open in a new tab, press Ctrl+S, and save it as ' + script + ' in Downloads.' })
      ]),
      el('li', {}, [
        el('p', { text: 'Download the starter, save it in the same folder, and double-click it. It finds Python, Anaconda included, and starts the helper.' }),
        link('Download ' + LocalHost.HOST_LAUNCHER_NAME, LocalHost.hostDownloadHref(LocalHost.HOST_LAUNCHER_NAME), { download: LocalHost.HOST_LAUNCHER_NAME }),
        el('p', { text: 'If Windows says it protected your PC, choose More info, then Run anyway.' }),
        advanced
      ]),
      el('li', { text: 'A new tab opens at ' + LocalHost.HOST_DEFAULT_ORIGIN + '. Use the app in that tab, and keep the helper window open. Closing the window stops the helper.' })
    ]);
    return el('div', { class: 'assistant-setup' }, [
      el('p', { class: 'assistant-notice', text: lead }),
      el('p', { text: 'GenAI.mil only answers through a small helper running on your own computer. You set it up once. It needs Python 3.9 or later, and Anaconda counts. Check with your command before you run it.' }),
      steps,
      el('p', { text: 'Your work in this tab is not carried over to the ' + LocalHost.HOST_DEFAULT_ORIGIN + ' tab. If GenAI.mil says your key is locked, open the unlock link it gives and sign in with your CAC.' })
    ]);
  }

  function buildControls(preset) {
    const notesBox = preset.notes
      ? el('textarea', { class: 'assistant-input assistant-notes', rows: '6', 'aria-label': 'Reviewing Officer notes (not stored)' })
      : null;
    const target = function () { return notesBox || document.getElementById(preset.targetId); };
    let controller = null;
    let busy = false;
    let lastOutput = '';
    let confirmedContent = null;

    const keyInput = el('input', { type: 'password', autocomplete: 'off', spellcheck: 'false', 'aria-label': 'GenAI.mil key', class: 'assistant-input' });
    const keyStatus = el('span', { class: 'assistant-status' });
    const keyLabel = el('label', { text: 'Your GenAI.mil key (held in memory only, never stored)' });
    const needKey = el('p', { class: 'assistant-status', text: NEED_KEY });
    const modelSel = el('select', { 'aria-label': 'Model', class: 'assistant-input' }, [
      el('option', { value: Client.DEFAULT_MODEL, text: Client.DEFAULT_MODEL })
    ]);
    const status = el('div', { class: 'assistant-status', role: 'status', 'aria-live': 'polite' });
    const output = el('div', { class: 'assistant-output', 'aria-label': 'GunnyBot answer' });
    const insertBtn = button('Insert into field (replaces its text)', function () {
      const t = target();
      if (!t || lastOutput === '') return;
      t.value = lastOutput;
      t.dispatchEvent(new Event('input', { bubbles: true }));
      status.textContent = 'Inserted. Review and edit it before you continue.';
      insertBtn.hidden = true;
    });
    insertBtn.hidden = true;
    const selectBtn = button('Select answer (then press Ctrl+C to copy)', function () { selectNodeText(output); });
    selectBtn.hidden = true;
    const stopBtn = button('Stop', function () { if (controller) controller.abort(); });
    stopBtn.hidden = true;
    const taskBtns = [];

    function syncModels() {
      const have = Array.prototype.map.call(modelSel.options, function (o) { return o.value; });
      if (have.join(',') !== shared.models.join(',')) {
        modelSel.textContent = '';
        shared.models.forEach(function (id) { modelSel.appendChild(el('option', { value: id, text: id })); });
      }
      modelSel.value = shared.model;
    }

    function refresh() {
      const has = Keyring.hasKey();
      keyStatus.textContent = has ? 'Key held in memory for this tab.' : 'No key set.';
      // With a key held, show only its status and Forget key. The field and
      // Use key come back after Forget key.
      keyLabel.hidden = has;
      keyInput.hidden = has;
      setKeyBtn.hidden = has;
      forgetBtn.hidden = !has;
      syncModels();
      taskBtns.forEach(function (b) { b.disabled = busy || !Keyring.hasKey(); });
      needKey.hidden = has;
      stopBtn.hidden = !busy;
    }

    function run(task) {
      if (busy || !Keyring.hasKey()) return;
      insertBtn.hidden = true;
      selectBtn.hidden = true;
      output.textContent = '';
      lastOutput = '';
      const ctx = pageContext(task, target());
      const needsMarks = task === 'draft' || task === 'checkConsistency';
      const hasBody = needsMarks ? ctx.results.length > 0 : ctx.text !== '';
      if (!hasBody) { status.textContent = 'Nothing to send yet. Enter some text first.'; return; }
      const content = buildUserContent(task, ctx);
      const verdict = Scan.scanForSensitiveData(content);
      if (verdict.blocked) { status.textContent = verdict.message; return; }
      if (verdict.warn && confirmedContent !== content) {
        confirmedContent = content;
        status.textContent = verdict.message;
        return;
      }
      confirmedContent = null;
      busy = true;
      controller = new AbortController();
      status.textContent = 'Asking GenAI.mil...';
      refresh();
      // One attempt. No automatic retry: a completion bills STARK credits.
      Client.chat({
        apiKey: Keyring.getKey(),
        model: shared.model,
        messages: buildMessages(task, content),
        signal: controller.signal
      }).then(function (r) {
        if (r.ok) {
          lastOutput = r.text;
          output.textContent = r.text;
          status.textContent = 'Done. Advisory only. Check it against MCO 1610.7B.';
          insertBtn.hidden = INSERT_TASKS.indexOf(task) === -1;
          selectBtn.hidden = !preset.notes;
        } else {
          status.textContent = r.error;
        }
      }).catch(function (err) {
        status.textContent = err && err.name === 'AbortError' ? 'Stopped.' : 'The request failed.';
      }).then(function () {
        busy = false;
        controller = null;
        refresh();
      });
    }

    const setKeyBtn = button('Use key', function () {
      if (keyInput.value.trim() === '') { keyStatus.textContent = 'Enter a key first.'; return; }
      Keyring.setKey(keyInput.value);
      keyInput.value = '';
      notifyAll();
    });
    const forgetBtn = button('Forget key', function () {
      Keyring.clearKey();
      keyInput.value = '';
      lastOutput = '';
      output.textContent = '';
      insertBtn.hidden = true;
      selectBtn.hidden = true;
      if (notesBox) notesBox.value = '';
      notifyAll();
    });
    const loadBtn = button('Load models', function () {
      if (!Keyring.hasKey()) { status.textContent = 'Enter a key first.'; return; }
      Client.listModels(Keyring.getKey()).then(function (r) {
        if (!r.ok) { status.textContent = r.error; return; }
        const ids = r.models.indexOf(Client.DEFAULT_MODEL) === -1 ? [Client.DEFAULT_MODEL].concat(r.models) : r.models;
        shared.models = ids;
        if (ids.indexOf(shared.model) === -1) shared.model = Client.DEFAULT_MODEL;
        status.textContent = 'Loaded ' + r.models.length + ' models.';
        notifyAll();
      });
    });

    modelSel.addEventListener('change', function () { shared.model = modelSel.value; notifyAll(); });
    preset.tasks.forEach(function (task) {
      taskBtns.push(button(TASK_LABELS[task], function () { run(task); }));
    });
    listeners.push(refresh);
    refresh();

    keyInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); setKeyBtn.click(); }
    });

    const common = [
      keyLabel,
      keyInput,
      el('div', { class: 'assistant-row' }, [setKeyBtn, forgetBtn, keyStatus]),
      el('label', { text: 'Model' }),
      el('div', { class: 'assistant-row' }, [modelSel, loadBtn])
    ];
    if (preset.tasks.length === 0) {
      // Start page: key and model only. The task buttons live with the fields.
      return el('div', { class: 'assistant-controls' }, common.concat([
        el('p', { class: 'assistant-status', text: START_READY }),
        status
      ]));
    }
    // Inside the evaluation: task buttons only. The key and model are set
    // once, in the GunnyBot panel on the main page.
    const lead = notesBox
      ? [el('p', { class: 'assistant-notice', text: K_NOTE }), el('label', { text: 'Your notes for Section K (not stored)' }), notesBox]
      : [];
    return el('div', { class: 'assistant-controls' }, lead.concat([
      needKey,
      el('div', { class: 'assistant-row' }, taskBtns.concat([stopBtn])),
      status,
      output,
      insertBtn,
      selectBtn
    ]));
  }

  /**
   * Build one panel.
   * @param {{targetId: string, tasks: string[]}} preset The field and tasks.
   * @returns {HTMLElement} The panel element.
   */
  function buildPanel(preset) {
    const local = LocalHost.isLoopback(window.location.hostname);
    const isStart = preset.tasks.length === 0;
    const title = isStart ? 'GunnyBot (optional): set it up before you start'
      : preset.notes ? 'RO: draft Section K comments with GunnyBot (optional, GenAI.mil)'
      : 'GunnyBot (optional, GenAI.mil)';
    return el('details', { class: 'assistant-panel' }, [
      el('summary', { text: title }),
      el('p', { class: 'assistant-notice', text: NOTICE }),
      local ? buildControls(preset) : buildSetup(isStart ? START_SETUP_LEAD : LATE_SETUP_LEAD)
    ]);
  }

  /**
   * Put a panel in each element marked data-assistant-panel.
   * @returns {void}
   */
  function mountAll() {
    document.querySelectorAll('[data-assistant-panel]').forEach(function (host) {
      const preset = PRESETS[host.getAttribute('data-assistant-panel')];
      if (preset && host.childElementCount === 0) host.appendChild(buildPanel(preset));
    });
  }

  const api = {
    renderDirectedComment: renderDirectedComment,
    buildUserContent: buildUserContent,
    buildMessages: buildMessages,
    mountAll: mountAll,
    PRESETS: PRESETS,
    TASK_LABELS: TASK_LABELS,
    K_NOTE: K_NOTE,
    START_SETUP_LEAD: START_SETUP_LEAD,
    NOTICE: NOTICE
  };

  if (typeof window !== 'undefined') {
    window.FitrepAssistantPanel = api;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll);
    else mountAll();
  }
  if (isNode) module.exports = api;
})();
