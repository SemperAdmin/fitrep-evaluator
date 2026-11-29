// Section B (billet description) and Section C (billet accomplishments)
// comment boxes. Free text the RS writes; stored on evaluationMeta.sectionB
// and evaluationMeta.sectionC. Advisory checks only; nothing here blocks.
// Rules: MCO 1610.7B ch. 4 para 5 (Section B) and para 6 (Section C).

const SECTION_BC_INFO = {
    B: {
        title: 'Section B - Billet Description',
        cite: 'MCO 1610.7B ch. 4 para 5',
        hint: 'Describe the scope of duties on which the MRO is evaluated. Bulletized, each entry preceded by a distinctive mark (dash or circle). '
            + 'Restrict to the space provided; no addendum pages. Leave blank on an extended report (Section B is not completed).'
    },
    C: {
        title: 'Section C - Billet Accomplishments',
        cite: 'MCO 1610.7B ch. 4 para 6',
        hint: 'List results and achievements, objective rather than qualitative. Bulletized, each entry preceded by a distinctive mark. '
            + 'Do not address awards, commendatory material, adverse material or disciplinary action. '
            + 'Leave blank on N/O and extended reports (Section C is not completed).'
    }
};

const SECTION_C_OFF_LIMITS = /\b(awards?|medals?|commendations?|commendatory|NJP|court[- ]martial|adverse|disciplinary|derogatory)\b/i;
const SECTION_BC_BULLET = /^\s*[-*•◦○▪–o]\s+\S/;
const SECTION_BC_ADDENDUM_RANKS = ['Col', 'CWO5'];

/**
 * Advisory checks for the Section B or C text. Never blocks.
 * @param {string} section 'B' or 'C'.
 * @param {string} text The RS's text.
 * @param {{marineRank?: string}} [meta] Evaluation meta (rank only).
 * @returns {{message: string, cite: string}[]} Advisory messages.
 */
function checkSectionBC(section, text, meta) {
    const info = SECTION_BC_INFO[section];
    const out = [];
    if (!info) return out;
    const src = String(text || '');
    const m = meta || {};
    if (SECTION_BC_ADDENDUM_RANKS.indexOf(m.marineRank) !== -1) {
        out.push({
            message: m.marineRank + ' reports do not use Section ' + section
                + ' on page 1; the narrative goes on an addendum page.',
            cite: 'MCO 1610.7B ch. 4 para 2b(3)'
        });
    }
    if (!src.trim()) return out;
    const lines = src.split(/\r?\n/).filter(l => l.trim());
    if (lines.some(l => !SECTION_BC_BULLET.test(l))) {
        out.push({ message: 'Start each entry on its own line with a distinctive mark such as a dash.', cite: info.cite });
    }
    if (typeof checkSectionIStyle === 'function') {
        checkSectionIStyle(src).filter(w => w.type !== 'placeholder').forEach(w => {
            out.push({ message: w.message + (w.count > 1 ? ' (' + w.count + ' times)' : ''), cite: w.cite });
        });
    }
    if (section === 'C') {
        const hit = src.match(SECTION_C_OFF_LIMITS);
        if (hit) {
            out.push({
                message: 'Section C should not address awards, commendatory material, adverse material or disciplinary action ("' + hit[0] + '").',
                cite: 'MCO 1610.7B ch. 4 para 6c(1)(c)'
            });
        }
    }
    return out;
}

/**
 * Store one box's text on evaluationMeta and refresh its advisories.
 * @param {string} section 'B' or 'C'.
 * @param {string} value The text.
 */
function updateSectionBC(section, value) {
    if (!SECTION_BC_INFO[section]) return;
    evaluationMeta['section' + section] = String(value || '');
    renderSectionBCAdvisory(section);
}

/**
 * Redraw the advisory list under one box.
 * @param {string} section 'B' or 'C'.
 */
function renderSectionBCAdvisory(section) {
    const box = document.getElementById('sectionBCAdvisory' + section);
    if (!box) return;
    box.textContent = '';
    const items = checkSectionBC(section, evaluationMeta['section' + section], evaluationMeta);
    if (!items.length) return;
    const ul = document.createElement('ul');
    items.forEach(it => {
        const li = document.createElement('li');
        li.textContent = it.message + ' [' + it.cite + ']';
        ul.appendChild(li);
    });
    box.appendChild(ul);
}

/**
 * Build the two comment boxes once, then fill them from evaluationMeta.
 */
function renderSectionBCBoxes() {
    const host = document.getElementById('sectionBCBoxes');
    if (!host) return;
    if (!host.querySelector('textarea')) {
        ['B', 'C'].forEach(section => {
            const info = SECTION_BC_INFO[section];
            const wrap = document.createElement('div');
            wrap.className = 'section-bc-box';
            const label = document.createElement('label');
            label.className = 'form-label';
            label.htmlFor = 'sectionBCText' + section;
            label.textContent = info.title + ' (optional)';
            const hint = document.createElement('p');
            hint.className = 'section-bc-hint';
            hint.textContent = info.hint + ' [' + info.cite + ']';
            const ta = document.createElement('textarea');
            ta.id = 'sectionBCText' + section;
            ta.className = 'section-i-textarea section-bc-textarea';
            ta.rows = 5;
            ta.dataset.action = 'update-section-bc';
            ta.dataset.section = section;
            const adv = document.createElement('div');
            adv.id = 'sectionBCAdvisory' + section;
            adv.className = 'section-i-style-check';
            adv.setAttribute('role', 'status');
            adv.setAttribute('aria-live', 'polite');
            // Optional GunnyBot helper for this box (CHARTER-AMENDMENT-001.md).
            const mount = document.createElement('div');
            mount.setAttribute('data-assistant-panel', 'section' + section);
            wrap.append(label, hint, ta, adv, mount);
            host.appendChild(wrap);
        });
    }
    if (typeof window !== 'undefined' && window.FitrepAssistantPanel) window.FitrepAssistantPanel.mountAll();
    ['B', 'C'].forEach(section => {
        const ta = document.getElementById('sectionBCText' + section);
        if (ta) ta.value = evaluationMeta['section' + section] || '';
        renderSectionBCAdvisory(section);
    });
}
