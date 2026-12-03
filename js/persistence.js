/**
 * Save and resume (CHARTER-AMENDMENT-002.md).
 *
 * Keeps the evaluation in progress in ONE localStorage key, 'fitrep.draft.v1',
 * on this device, and lets the user download that same data as a .json file
 * and load it back. Nothing is sent anywhere. The GenAI.mil key is never part
 * of the draft. A loaded file is untrusted data: it is size-checked, parsed,
 * validated field by field, rebuilt into fresh objects, and shown only as text.
 *
 * The actions live in the header File menu (js/headerMenus.js), which calls
 * the API below. The only page element this file draws is the one-line resume
 * strip on the main page, shown when a saved draft is waiting.
 *
 * Loaded after the evaluation scripts. Public surface: window.FitrepDraft.
 */
(function (global) {
    'use strict';

    var STORAGE_KEY = 'fitrep.draft.v1';
    var SCHEMA = 'fitrep-draft';
    var VERSION = 1;
    var MAX_BYTES = 2 * 1024 * 1024;
    var AUTOSAVE_MS = 1000;
    var STEP_NAMES = ['setup', 'evaluation', 'comments', 'sectionI', 'summary'];
    var MAX_DEPTH = 12;
    var MAX_NODES = 100000;
    // Keys that can poison an object's prototype when copied.
    var DANGEROUS_KEY = /^(__proto__|constructor|prototype)$/;
    // Anything that looks like a credential is never written or read back.
    var SECRET_KEY = /(api[-_ ]?key|genai|secret|token|authorization|password|bearer)/i;
    var ID_RE = /^[A-Za-z0-9_]{1,80}$/;

    var timer = null;
    var lastBody = null;
    var pending = null; // a stored draft offered on the main page, not yet resumed or discarded
    var storageNote = '';
    var notedStorage = ''; // the storage problem already shown, so it is not repeated
    // After the user clears the draft, autosave stays off until they next edit something.
    var suspended = false;

    function report(err) {
        if (typeof global.logError === 'function') {
            try { global.logError(err); } catch (_) { /* never throw from the error path */ }
        }
    }

    function isPlainObject(v) {
        if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
        var p = Object.getPrototypeOf(v);
        return p === Object.prototype || p === null;
    }

    function ownKeys(o) {
        return Object.keys(o);
    }

    /**
     * Deep copy of JSON-safe data, dropping dangerous and credential-like keys.
     * @param {*} value Any value.
     * @param {number} depth Current depth.
     * @returns {*} A fresh JSON-safe copy.
     */
    function cleanClone(value, depth) {
        if (depth > MAX_DEPTH) return null;
        if (value === null || typeof value === 'string' || typeof value === 'boolean') return value;
        if (typeof value === 'number') return isFinite(value) ? value : null;
        if (Array.isArray(value)) {
            return value.map(function (v) { return cleanClone(v, depth + 1); });
        }
        if (typeof value === 'object') {
            var out = {};
            ownKeys(value).forEach(function (k) {
                if (DANGEROUS_KEY.test(k) || SECRET_KEY.test(k)) return;
                var v = value[k];
                if (v === undefined || typeof v === 'function') return;
                out[k] = cleanClone(v, depth + 1);
            });
            return out;
        }
        return null;
    }

    /**
     * Walk parsed JSON and refuse prototype-pollution keys, runaway depth or size.
     * @param {*} value Parsed JSON.
     * @param {number} depth Current depth.
     * @param {{n: number}} box Node counter.
     * @returns {string} An error message, or '' when the tree is acceptable.
     */
    function checkTree(value, depth, box) {
        box.n += 1;
        if (box.n > MAX_NODES) return 'The file is too complex.';
        if (depth > MAX_DEPTH) return 'The file is nested too deeply.';
        if (value === null || typeof value !== 'object') return '';
        var keys = ownKeys(value);
        for (var i = 0; i < keys.length; i++) {
            if (!Array.isArray(value) && DANGEROUS_KEY.test(keys[i])) {
                return 'The file contains a disallowed key.';
            }
            var e = checkTree(value[keys[i]], depth + 1, box);
            if (e) return e;
        }
        return '';
    }

    function str(v, max) {
        return typeof v === 'string' && v.length <= max;
    }

    function fail(msg) {
        return { ok: false, error: msg };
    }

    /**
     * Validate a parsed draft and rebuild it as fresh, sanitized objects.
     * @param {*} obj Parsed JSON.
     * @returns {{ok: boolean, error?: string, state?: object}} Result.
     */
    function validate(obj) {
        if (!isPlainObject(obj)) return fail('This is not a FITREP draft file.');
        if (obj.schema !== SCHEMA) return fail('This is not a FITREP draft file (wrong schema).');
        if (obj.version !== VERSION) return fail('Unsupported draft version. This app reads version ' + VERSION + '.');
        var treeErr = checkTree(obj, 0, { n: 0 });
        if (treeErr) return fail(treeErr);
        if (!str(obj.savedAt, 40) || isNaN(Date.parse(obj.savedAt))) return fail('The file has no valid save time.');
        if (STEP_NAMES.indexOf(obj.step) === -1) return fail('The file has an unknown step.');

        var meta = obj.meta;
        if (!isPlainObject(meta)) return fail('The file has no evaluation details.');
        if (!str(meta.marineName, 500) || !meta.marineName.trim()) return fail('The file has no evaluation details.');
        var metaStrings = ['marineRank', 'fromDate', 'toDate', 'evaluatorName', 'evaluatorRank', 'occasionType'];
        for (var i = 0; i < metaStrings.length; i++) {
            var mk = metaStrings[i];
            if (meta[mk] !== undefined && !str(meta[mk], 500)) return fail('The file has an invalid "' + mk + '".');
        }
        if (meta.sectionHApplies !== undefined && typeof meta.sectionHApplies !== 'boolean') {
            return fail('The file has an invalid "sectionHApplies".');
        }
        var longText = ['sectionIComments', 'directedComments'];
        for (var j = 0; j < longText.length; j++) {
            if (meta[longText[j]] !== undefined && !str(meta[longText[j]], 100000)) {
                return fail('The file has an invalid "' + longText[j] + '".');
            }
        }

        if (!isPlainObject(obj.results)) return fail('The file has no marks section.');
        var results = {};
        var rkeys = ownKeys(obj.results);
        if (rkeys.length > 200) return fail('The file has too many marks.');
        for (var r = 0; r < rkeys.length; r++) {
            var rk = rkeys[r];
            var rv = obj.results[rk];
            if (!ID_RE.test(rk) || !isPlainObject(rv)) return fail('A mark in the file is malformed.');
            if (typeof rv.grade !== 'string' || !/^[A-G]$/.test(rv.grade)) return fail('A mark in the file has an invalid grade.');
            if (rv.gradeNumber !== undefined && !(Number.isInteger(rv.gradeNumber) && rv.gradeNumber >= 0 && rv.gradeNumber <= 7)) {
                return fail('A mark in the file has an invalid grade number.');
            }
            if (rv.justification !== undefined && !str(rv.justification, 20000)) return fail('A justification in the file is invalid.');
            if (rv.section !== undefined && !str(rv.section, 300)) return fail('A mark in the file is malformed.');
            if (rv.trait !== undefined && !str(rv.trait, 300)) return fail('A mark in the file is malformed.');
            results[rk] = {
                section: rv.section === undefined ? '' : rv.section,
                trait: rv.trait === undefined ? '' : rv.trait,
                grade: rv.grade,
                gradeNumber: rv.gradeNumber === undefined ? rv.grade.charCodeAt(0) - 64 : rv.gradeNumber,
                justification: rv.justification === undefined ? '' : rv.justification
            };
        }

        var d = obj.directed;
        if (!isPlainObject(d) || !Array.isArray(d.selected) || !isPlainObject(d.data)) return fail('The file has an invalid directed-comments section.');
        if (d.selected.length > 60) return fail('The file has too many directed comments.');
        var selected = [];
        for (var s = 0; s < d.selected.length; s++) {
            if (typeof d.selected[s] !== 'string' || !ID_RE.test(d.selected[s])) return fail('The file has an invalid directed comment.');
            if (selected.indexOf(d.selected[s]) === -1) selected.push(d.selected[s]);
        }
        var data = {};
        var dkeys = ownKeys(d.data);
        if (dkeys.length > 60) return fail('The file has too many directed comments.');
        for (var k = 0; k < dkeys.length; k++) {
            var entry = d.data[dkeys[k]];
            if (!ID_RE.test(dkeys[k]) || !isPlainObject(entry)) return fail('The file has an invalid directed comment.');
            var fields = {};
            var fkeys = ownKeys(entry);
            if (fkeys.length > 40) return fail('The file has an invalid directed comment.');
            for (var f = 0; f < fkeys.length; f++) {
                if (!ID_RE.test(fkeys[f]) || !str(entry[fkeys[f]], 5000)) return fail('The file has an invalid directed comment field.');
                fields[fkeys[f]] = entry[fkeys[f]];
            }
            data[dkeys[k]] = fields;
        }

        var si = obj.sectionI;
        if (!isPlainObject(si) || !str(si.text, 100000) || !str(si.generated, 100000)) return fail('The file has an invalid Section I.');
        if (si.style !== undefined && !str(si.style, 40)) return fail('The file has an invalid Section I.');

        var nav = obj.nav;
        if (!isPlainObject(nav)) return fail('The file has no position.');
        if (!(Number.isInteger(nav.currentTraitIndex) && nav.currentTraitIndex >= 0 && nav.currentTraitIndex <= 500)) return fail('The file has an invalid position.');
        if (typeof nav.currentEvaluationLevel !== 'string' || !/^[A-G]$/.test(nav.currentEvaluationLevel)) return fail('The file has an invalid position.');

        // Drafts saved before Sections B and C were removed may carry their
        // text. Those fields are ignored: this tool no longer has the boxes.
        var cleanMeta = cleanClone(meta, 0);
        delete cleanMeta.sectionB;
        delete cleanMeta.sectionC;

        return {
            ok: true,
            state: {
                schema: SCHEMA,
                version: VERSION,
                savedAt: obj.savedAt,
                step: obj.step,
                meta: cleanMeta,
                results: results,
                directed: { selected: selected, data: data },
                sectionI: { text: si.text, generated: si.generated, style: si.style === undefined ? 'scaffold' : si.style },
                nav: { currentTraitIndex: nav.currentTraitIndex, currentEvaluationLevel: nav.currentEvaluationLevel }
            }
        };
    }

    /**
     * Parse and validate the text of a draft file or stored draft.
     * @param {string} text File or storage text.
     * @returns {{ok: boolean, error?: string, state?: object}} Result.
     */
    function parse(text) {
        if (typeof text !== 'string') return fail('The file could not be read.');
        if (text.length > MAX_BYTES) return fail('The file is larger than 2 MB, so it is not a FITREP draft.');
        var obj;
        try { obj = JSON.parse(text); } catch (_) { return fail('The file is not valid JSON.'); }
        return validate(obj);
    }

    // ---- reading the live app state -------------------------------------

    function liveMeta() { return (typeof global.evaluationMeta === 'object' && global.evaluationMeta) || {}; }
    function liveResults() { return (typeof global.evaluationResults === 'object' && global.evaluationResults) || {}; }

    // Globals declared with let in other scripts are not window properties,
    // so they are read by bare name with a typeof guard.
    function liveSelected() {
        return typeof selectedDirectedComments !== 'undefined' && Array.isArray(selectedDirectedComments) ? selectedDirectedComments : []; // eslint-disable-line no-undef
    }
    function liveDirectedData() {
        return typeof directedCommentsData !== 'undefined' && directedCommentsData ? directedCommentsData : {}; // eslint-disable-line no-undef
    }

    function visible(id) {
        var el = global.document && global.document.getElementById(id);
        return !!(el && global.getComputedStyle && global.getComputedStyle(el).display !== 'none');
    }

    /**
     * Which step is on screen, read from the cards (currentStep is not updated
     * by every transition).
     * @returns {string} One of the step names.
     */
    function detectStep() {
        if (!global.document) return 'setup';
        if (visible('summaryCard')) return 'summary';
        if (visible('sectionIGenerationCard')) return 'sectionI';
        if (visible('directedCommentsCard')) return 'comments';
        if (visible('evaluationContainer') || visible('reviewCard')) return 'evaluation';
        if (visible('setupCard')) return 'setup';
        if (typeof currentStep !== 'undefined' && STEP_NAMES.indexOf(currentStep) !== -1) return currentStep; // eslint-disable-line no-undef
        return 'setup';
    }

    /**
     * Whether an evaluation has been started (the setup step was completed).
     * @returns {boolean} True when there is work to save.
     */
    function started() {
        var m = liveMeta();
        return typeof m.marineName === 'string' && m.marineName.trim() !== '';
    }

    /**
     * Build the draft object from the live state. The GenAI key is never read.
     * @param {boolean} [withTime] When false, omit savedAt (used to detect changes).
     * @returns {object} The draft.
     */
    function buildSnapshot(withTime) {
        var nav = { currentTraitIndex: 0, currentEvaluationLevel: 'B' };
        try {
            if (global.Evaluation && typeof global.Evaluation.captureNavState === 'function') {
                var n = global.Evaluation.captureNavState();
                nav = { currentTraitIndex: n.currentTraitIndex, currentEvaluationLevel: n.currentEvaluationLevel };
            }
        } catch (e) { report(e); }
        var ta = global.document && global.document.getElementById('sectionITextarea');
        var meta = cleanClone(liveMeta(), 0);
        var text = ta && typeof ta.value === 'string' ? ta.value : (typeof meta.sectionIComments === 'string' ? meta.sectionIComments : '');
        var snap = {
            schema: SCHEMA,
            version: VERSION,
            savedAt: withTime === false ? '' : new Date().toISOString(),
            step: detectStep(),
            meta: meta,
            results: cleanClone(liveResults(), 0),
            directed: { selected: cleanClone(liveSelected(), 0), data: cleanClone(liveDirectedData(), 0) },
            sectionI: {
                text: text,
                generated: typeof generatedSectionI === 'string' ? generatedSectionI : '', // eslint-disable-line no-undef
                style: typeof currentGenerationStyle === 'string' ? currentGenerationStyle : 'scaffold' // eslint-disable-line no-undef
            },
            nav: nav
        };
        return snap;
    }

    /**
     * The draft as JSON text.
     * @returns {string} JSON.
     */
    function serialize() {
        return JSON.stringify(buildSnapshot(true), null, 2);
    }

    // ---- storage ---------------------------------------------------------

    function store() {
        try { return global.localStorage || null; } catch (_) { return null; }
    }

    function readStored() {
        var s = store();
        if (!s) return null;
        try { return s.getItem(STORAGE_KEY); } catch (_) { return null; }
    }

    /**
     * Write the draft now, if there is something to save and it changed.
     * @returns {boolean} True when the draft on this device is current.
     */
    function flush() {
        if (timer) { clearTimeout(timer); timer = null; }
        if (suspended) return false;
        if (pending) return false; // do not overwrite a stored draft the user has not resolved
        if (!started()) return false;
        var s = store();
        if (!s) { storageNote = 'This browser is blocking local storage. Use File, Download my work (.json), to keep your work.'; refreshUI(); return false; }
        try {
            var body = JSON.stringify(buildSnapshot(false));
            if (body === lastBody && readStored() !== null) return true;
            s.setItem(STORAGE_KEY, JSON.stringify(buildSnapshot(true)));
            lastBody = body;
            if (storageNote) { storageNote = ''; refreshUI(); }
            return true;
        } catch (e) {
            storageNote = 'Could not save on this device (storage full or blocked). Use File, Download my work (.json).';
            report(e);
            refreshUI();
            return false;
        }
    }

    function scheduleSave() {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () { timer = null; flush(); refreshUI(); }, AUTOSAVE_MS);
    }

    /**
     * Remove the saved draft from this device.
     * @returns {void}
     */
    function clear() {
        if (timer) { clearTimeout(timer); timer = null; }
        pending = null;
        lastBody = null;
        suspended = true;
        var s = store();
        if (s) { try { s.removeItem(STORAGE_KEY); } catch (e) { report(e); } }
        refreshUI();
    }

    // ---- restoring -------------------------------------------------------

    function clearObject(o) {
        ownKeys(o).forEach(function (k) { delete o[k]; });
    }

    function setValue(id, value) {
        var el = global.document && global.document.getElementById(id);
        if (el && typeof value === 'string') el.value = value;
    }

    function restoreDirectedFields() {
        if (!global.document) return;
        var data = liveDirectedData();
        liveSelected().forEach(function (key) {
            var saved = data[key] ? JSON.parse(JSON.stringify(data[key])) : {};
            var sel = global.document.querySelectorAll('select[data-action="update-dynamic-comment"]');
            for (var i = 0; i < sel.length; i++) {
                if (sel[i].dataset.commentKey !== key) continue;
                if (saved.selectedOption && typeof global.updateDynamicComment === 'function') {
                    global.updateDynamicComment(key, saved.selectedOption);
                    sel[i].value = saved.selectedOption;
                    data[key] = saved; // updateDynamicComment resets the entry
                }
            }
            var inputs = global.document.querySelectorAll('[data-action="update-directed-comment"]');
            for (var j = 0; j < inputs.length; j++) {
                var el = inputs[j];
                if (el.dataset.commentKey !== key) continue;
                var v = saved[el.dataset.fieldKey];
                if (typeof v !== 'string') continue;
                el.value = (el.type === 'date' && /^\d{8}$/.test(v)) ? v.slice(0, 4) + '-' + v.slice(4, 6) + '-' + v.slice(6) : v;
            }
            if (typeof global.updateCommentPreview === 'function' && global.document.getElementById('preview-' + key)) {
                global.updateCommentPreview(key);
            }
        });
    }

    function call(name, arg) {
        if (typeof global[name] === 'function') return global[name](arg);
        return undefined;
    }

    /**
     * Put a validated draft back into the app and show its step.
     * @param {object} st A state returned by validate().
     * @returns {void}
     */
    function apply(st) {
        // Setup details (the object reference is shared, so mutate in place).
        var meta = liveMeta();
        clearObject(meta);
        Object.assign(meta, cleanClone(st.meta, 0));
        delete meta.sectionB;
        delete meta.sectionC;
        var results = liveResults();
        clearObject(results);
        Object.assign(results, st.results);

        // Directed comments: keep only the keys the app knows.
        var known = typeof directedComments !== 'undefined' && directedComments ? directedComments : null; // eslint-disable-line no-undef
        var sel = liveSelected();
        sel.length = 0;
        var data = liveDirectedData();
        clearObject(data);
        st.directed.selected.forEach(function (k) {
            if (known && !Object.prototype.hasOwnProperty.call(known, k)) return;
            sel.push(k);
            data[k] = st.directed.data[k] ? Object.assign({}, st.directed.data[k]) : {};
        });

        if (typeof generatedSectionI !== 'undefined') generatedSectionI = st.sectionI.generated; // eslint-disable-line no-undef
        if (typeof currentGenerationStyle !== 'undefined') currentGenerationStyle = st.sectionI.style; // eslint-disable-line no-undef

        if (global.Evaluation && typeof global.Evaluation.applyNavState === 'function') {
            global.Evaluation.applyNavState(st.nav);
        }

        if (!global.document) return;
        try { if (global.FitrepAssistantPanel && typeof global.FitrepAssistantPanel.resetAll === 'function') global.FitrepAssistantPanel.resetAll(); } catch (e) { report(e); }

        // Setup form, so editing from the beginning shows what was entered.
        setValue('marineNameInput', meta.marineName);
        setValue('fromDateInput', meta.fromDate);
        setValue('toDateInput', meta.toDate);
        setValue('marineRankSelect', meta.marineRank);
        call('syncOccasionAvailability');
        setValue('evaluationOccasionSetup', meta.occasionType);
        setValue('evaluatorNameInput', meta.evaluatorName);
        setValue('reportingSeniorSelect', meta.sectionHApplies === true ? 'yes' : 'no');
        call('updateEvaluatorSetupDisplay');

        ['dataWarning'].forEach(function (id) {
            var el = global.document.getElementById(id);
            if (el) el.style.display = 'none';
        });

        switch (st.step) {
            case 'evaluation':
                // showEvaluationStep() calls a renderCurrentTrait that is not global
                // (it lives in evaluation.js), so show the container and render here,
                // as startEvaluation() does in its fallback.
                call('hideAllCards');
                var ec = global.document.getElementById('evaluationContainer');
                if (ec) ec.style.display = 'block';
                if (global.Evaluation && typeof global.Evaluation.renderCurrentTrait === 'function') global.Evaluation.renderCurrentTrait();
                if (global.Evaluation && typeof global.Evaluation.updateProgress === 'function') global.Evaluation.updateProgress();
                break;
            case 'comments':
                call('showDirectedCommentsScreen');
                restoreDirectedFields();
                setText('progressText', 'Directed Comments Selection');
                break;
            case 'sectionI':
                call('showSectionIGeneration');
                var ta = global.document.getElementById('sectionITextarea');
                if (ta) ta.value = st.sectionI.text;
                call('updateSectionIWordCount');
                call('renderSectionIStyleCheck');
                break;
            case 'summary':
                call('hideAllCards'); // a draft loaded on the main page must not leave that card showing
                if (typeof global.evaluationShowSummary === 'function') global.evaluationShowSummary();
                else call('showSummaryStep');
                break;
            default:
                call('showSetupCard');
        }
        try { if (typeof updateNavigationState === 'function') updateNavigationState(st.step); } catch (e) { report(e); } // eslint-disable-line no-undef
        try { global.document.dispatchEvent(new global.CustomEvent('fitrep:state')); } catch (e) { report(e); }
        try { if (typeof global.scrollTo === 'function') global.scrollTo({ top: 0, behavior: 'auto' }); } catch (_) { /* no layout in tests */ }
    }

    function setText(id, text) {
        var el = global.document && global.document.getElementById(id);
        if (el) el.textContent = text;
    }

    // ---- download, upload, resume ---------------------------------------

    function pad(n) { return (n < 10 ? '0' : '') + n; }

    /**
     * Filename for the download, in local time.
     * @param {Date} [d] Date to name; now by default.
     * @returns {string} fitrep-draft-YYYYMMDD-HHMM.json
     */
    function fileName(d) {
        d = d || new Date();
        return 'fitrep-draft-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '-' + pad(d.getHours()) + pad(d.getMinutes()) + '.json';
    }

    // Short messages go to the page's toast (js/utils.js); silent without one.
    function say(text, bad) {
        if (typeof global.showToast === 'function') {
            try { global.showToast(text, bad ? 'error' : 'success'); } catch (e) { report(e); }
        }
    }

    function download() {
        var text = null;
        if (started()) text = serialize();
        else {
            var stored = readStored();
            if (stored && parse(stored).ok) text = stored;
        }
        if (!text) { say('There is nothing to download yet.', true); return; }
        try {
            var blob = new Blob([text], { type: 'application/json' });
            var url = URL.createObjectURL(blob);
            var a = global.document.createElement('a');
            a.href = url;
            a.download = fileName();
            a.style.display = 'none';
            global.document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
            say('Download started: ' + a.download + '. The file stays where you save it. Use synthetic data only.');
        } catch (e) {
            report(e);
            say('Could not start the download.', true);
        }
    }

    /**
     * Load a draft from text (a file's contents) and make it the working state.
     * @param {string} text File contents.
     * @returns {{ok: boolean, error?: string}} Result.
     */
    function loadText(text) {
        var res = parse(text);
        if (!res.ok) return res;
        apply(res.state);
        pending = null;
        lastBody = null;
        suspended = false;
        flush();
        refreshUI();
        return { ok: true };
    }

    function onFile(input) {
        var file = input.files && input.files[0];
        input.value = '';
        if (!file) return;
        if (file.size > MAX_BYTES) { say('That file is larger than 2 MB, so it is not a FITREP draft. Nothing was loaded.', true); return; }
        if (started() && Object.keys(liveResults()).length > 0 &&
            !global.confirm('Replace the evaluation in progress with the contents of this file?')) return;
        var reader = new global.FileReader();
        reader.onerror = function () { say('The file could not be read. Nothing was loaded.', true); };
        reader.onload = function () {
            var r = loadText(String(reader.result));
            if (r.ok) say('Loaded ' + file.name + '.');
            else say(r.error + ' Nothing was loaded.', true);
        };
        reader.readAsText(file);
    }

    /**
     * Open the browser's file chooser and load the chosen draft file.
     * @returns {void}
     */
    function pickFile() {
        if (!global.document) return;
        var input = global.document.createElement('input');
        input.type = 'file';
        input.accept = '.json,application/json';
        input.setAttribute('aria-label', 'Load a saved FITREP draft file');
        input.style.display = 'none';
        input.addEventListener('change', function () { onFile(input); input.remove(); });
        global.document.body.appendChild(input);
        input.click();
    }

    function resume() {
        if (!pending) return;
        var st = pending;
        apply(st);
        pending = null;
        lastBody = null;
        suspended = false;
        flush();
        refreshUI();
        say('Resumed your saved evaluation.');
    }

    /**
     * Delete the saved draft from this device, after asking.
     * @returns {void}
     */
    function discard() {
        if (!global.confirm('Delete the saved draft from this device? This cannot be undone.')) return;
        clear();
        say('Saved draft deleted from this device. Autosave stays off until you next change something.');
    }

    // ---- UI --------------------------------------------------------------

    function el(tag, attrs, text) {
        var e = global.document.createElement(tag);
        Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
        if (text) e.textContent = text;
        return e;
    }

    // The one-line strip: "Resume saved evaluation (saved <time>) . Resume . Discard".
    function buildStrip(host) {
        host.textContent = '';
        host.hidden = true;
        var msg = el('span', { 'data-resume-text': '' });
        var rb = el('button', { type: 'button', 'class': 'resume-strip__btn', 'data-draft-resume': '' }, 'Resume');
        rb.addEventListener('click', resume);
        var db = el('button', { type: 'button', 'class': 'resume-strip__btn', 'data-draft-discard': '' }, 'Discard');
        db.addEventListener('click', discard);
        host.appendChild(msg);
        host.appendChild(el('span', { 'aria-hidden': 'true' }, ' · '));
        host.appendChild(rb);
        host.appendChild(el('span', { 'aria-hidden': 'true' }, ' · '));
        host.appendChild(db);
    }

    function refreshUI() {
        if (!global.document) return;
        var strips = global.document.querySelectorAll('[data-resume-strip]');
        for (var i = 0; i < strips.length; i++) {
            var b = strips[i];
            b.hidden = !pending;
            var t = b.querySelector('[data-resume-text]');
            if (pending && t) {
                t.textContent = 'Resume saved evaluation (saved ' + new Date(pending.savedAt).toLocaleString() + ')';
            }
        }
        if (storageNote && storageNote !== notedStorage) { notedStorage = storageNote; say(storageNote, true); }
        if (!storageNote) notedStorage = '';
    }

    function wireAutosave() {
        ['input', 'change', 'click'].forEach(function (type) {
            global.document.addEventListener(type, function () {
                // An edit (not a mere click) ends the pause that follows "Clear saved draft".
                if (type !== 'click') suspended = false;
                if (started()) scheduleSave();
            }, true);
        });
        // Step changes: the cards are shown and hidden by style and class.
        if (typeof global.MutationObserver === 'function') {
            var mo = new global.MutationObserver(function () { if (started()) scheduleSave(); });
            ['evaluationContainer', 'reviewCard', 'directedCommentsCard', 'sectionIGenerationCard', 'summaryCard', 'setupCard'].forEach(function (id) {
                var c = global.document.getElementById(id);
                if (c) mo.observe(c, { attributes: true, attributeFilter: ['style', 'class'] });
            });
        }
        global.addEventListener('pagehide', function () { flush(); });
        global.document.addEventListener('visibilitychange', function () {
            if (global.document.visibilityState === 'hidden') flush();
        });
    }

    function init() {
        var hosts = global.document.querySelectorAll('[data-resume-strip]');
        for (var i = 0; i < hosts.length; i++) buildStrip(hosts[i]);
        var stored = readStored();
        if (stored !== null) {
            var res = parse(stored);
            if (res.ok) pending = res.state;
            else {
                // Unreadable or from an unknown version: do not keep, do not crash.
                try { store().removeItem(STORAGE_KEY); } catch (e) { report(e); }
                say('A saved draft on this device could not be read and was removed.', true);
            }
        }
        refreshUI();
        wireAutosave();
    }

    global.FitrepDraft = {
        STORAGE_KEY: STORAGE_KEY,
        SCHEMA: SCHEMA,
        VERSION: VERSION,
        MAX_BYTES: MAX_BYTES,
        buildSnapshot: buildSnapshot,
        serialize: serialize,
        parse: parse,
        validate: validate,
        apply: apply,
        loadText: loadText,
        flush: flush,
        clear: clear,
        fileName: fileName,
        download: download,
        pickFile: pickFile,
        resume: resume,
        discard: discard,
        hasPending: function () { return !!pending; }
    };

    if (global.document) {
        if (global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', init);
        else init();
    }
})(typeof window !== 'undefined' ? window : globalThis);
