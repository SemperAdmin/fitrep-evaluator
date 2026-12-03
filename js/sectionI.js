// Section I Comment Scaffold and Style Check
// MCO 1610.7B ch. 4 par. 13: mandatory comments first, then directed comments,
// then additional comments. The scaffold only rearranges what the RS entered;
// it never adds facts or descriptive wording. GunnyBot is the separate AI aid.
let generatedSectionI = '';
// The style of the last Section I build: scaffold, comprehensive, concise or
// promotion-focused. utils.js resets it and persistence.js saves it.
let currentGenerationStyle = 'scaffold';

// Bracketed fill-ins the RS completes. The tool cannot know these.
const SECTION_I_OPENING_PLACEHOLDER =
    '[Overall word picture: who the MRO is and how they performed in the billet.]';
const SECTION_I_PERFORMANCE_PLACEHOLDER =
    '[2–4 sentences of specific performance and impact from your justifications.]';
const SECTION_I_ADDITIONAL_PLACEHOLDER =
    '[Optional: education, PME, volunteer or community service.]';
const SECTION_I_CLOSE_PLACEHOLDER =
    '[Potential and recommendations: next assignment, resident PME.] [Promotion line, e.g. Promote with peers.]';
const SECTION_I_MAX_FACTS = 3;
const SECTION_I_MIN_FACT_WORDS = 6;
const SECTION_I_FILLER = ['results achieved during the reporting period'];

// Style check (MCO 1610.7B ch. 4 par. 13c(2)). Warnings only; never blocks.
const SECTION_I_CITE_SUPERLATIVE = 'MCO 1610.7B ch. 4 par. 13c(2)(a)';
const SECTION_I_CITE_FORMAT = 'MCO 1610.7B ch. 4 par. 13c(2)(c)';

// Deliberately modest. "outstanding" is omitted because it is also a defined
// mark-level word; "most" is included but has legitimate uses, so it only warns.
const SECTION_I_SUPERLATIVES = [
    'best', 'finest', 'greatest', 'most', 'unmatched', 'matchless', 'impeccable',
    'immensely', 'absolute', 'absolutely', 'unparalleled', 'superb', 'peerless',
    'flawless', 'perfect', 'tremendous'
];

// ALL-CAPS words that are normal acronyms and are not flagged.
const SECTION_I_ACRONYMS = [
    'MRO', 'RS', 'RO', 'USMC', 'USMCR', 'USN', 'DOD', 'MOS', 'PFT', 'CFT', 'NCO', 'SNCO',
    'MCO', 'FITREP', 'PME', 'BCP', 'WHTR', 'NJP', 'TAD', 'PCS', 'FMF', 'MEF', 'MAGTF',
    'OIC', 'NCOIC', 'CO', 'XO', 'SNM', 'IAW', 'MCTFS', 'OMPF', 'NAVMC', 'MARADMIN',
    'II', 'III', 'IV', 'VI', 'VII', 'VIII', 'IX', 'XI', 'XII'
];

function sectionIEndSentence(text) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    return /[.!?]$/.test(t) ? t : t + '.';
}

const SECTION_I_FACT_MAX = 160;

/**
 * First sentence of a justification, cut at a word boundary if longer than
 * SECTION_I_FACT_MAX. A cut sentence ends in an ellipsis, not a full stop.
 * @param {string} text The RS's justification.
 * @returns {string} One sentence of the RS's own words.
 */
function sectionIKeyFact(text) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (!t) return '';
    const m = t.match(/^.*?[.!?](?=\s|$)/);
    const first = m ? m[0] : t;
    if (first.length <= SECTION_I_FACT_MAX) return sectionIEndSentence(first);
    const cut = first.slice(0, SECTION_I_FACT_MAX + 1);
    const at = cut.lastIndexOf(' ');
    return cut.slice(0, at > 0 ? at : SECTION_I_FACT_MAX).replace(/[\s,;:.-]+$/, '') + '…';
}

function sectionINorm(text) {
    return String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

let sectionIDescriptorCache = null;

// Every grade descriptor and trait description in js/data.js, normalized.
function sectionIDescriptors() {
    if (sectionIDescriptorCache) return sectionIDescriptorCache;
    const out = SECTION_I_FILLER.map(sectionINorm);
    if (typeof firepData !== 'undefined' && firepData && firepData.sections) {
        Object.keys(firepData.sections).forEach(sk => {
            const traits = (firepData.sections[sk] && firepData.sections[sk].traits) || {};
            Object.keys(traits).forEach(tk => {
                const t = traits[tk] || {};
                [t.description].concat(Object.values(t.gradeDescriptions || {})).forEach(d => {
                    const n = sectionINorm(d);
                    if (n) out.push(n);
                });
            });
        });
        sectionIDescriptorCache = out;
    }
    return out;
}

// True when text is empty, too short, or is (part of) a grade descriptor.
function sectionIUnusable(full, first) {
    if (!first || first.split(/\s+/).length < SECTION_I_MIN_FACT_WORDS) return true;
    const nf = sectionINorm(full);
    const n1 = sectionINorm(first);
    return sectionIDescriptors().some(d =>
        nf.includes(d) || n1.includes(d) ||
        (nf.length >= 20 && d.includes(nf)) || (n1.length >= 20 && d.includes(n1)));
}

function sectionISentence(text) {
    const s = sectionIKeyFact(text);
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
}

/**
 * Build a narrative Section I scaffold: one paragraph in the usual arc
 * (word picture, performance, additional items, potential and promotion),
 * then the directed comments, one per line. Only the RS's own justification
 * sentences are used; everything else is a bracketed fill-in. Up to three
 * justifications are used, strongest mark first, at most one per section, and
 * any that are empty, very short or copy a grade descriptor are skipped.
 * @param {Object} results evaluationResults-shaped map
 * @param {Array<string|{text: string, leading: boolean}>|string} directedComments
 *   directed comments in Section I order; a leading item goes before the
 *   mandatory comments
 * @returns {string}
 */
function buildSectionIScaffold(results, directedComments) {
    const entries = Object.keys(results || {}).map((key, order) => {
        const r = results[key] || {};
        const justification = String(r.justification || '').replace(/\s+/g, ' ').trim();
        const sentence = sectionISentence(justification);
        return {
            order,
            section: String(r.section || '').trim(),
            gradeNumber: Number(r.gradeNumber) || 0,
            sentence,
            bad: sectionIUnusable(justification, sectionIKeyFact(justification))
        };
    }).filter(e => !e.bad);

    const groups = [];
    entries.forEach(e => {
        const g = groups.find(x => x.section === e.section);
        if (!g) {
            groups.push({ section: e.section, first: e.order, best: e });
        } else if (e.gradeNumber > g.best.gradeNumber) {
            g.best = e;
        }
    });
    groups.sort((a, b) => (b.best.gradeNumber - a.best.gradeNumber) || (a.first - b.first));
    const facts = groups.slice(0, SECTION_I_MAX_FACTS).map(g => g.best.sentence);

    const paragraph = [
        SECTION_I_OPENING_PLACEHOLDER,
        facts.length ? facts.join(' ') : SECTION_I_PERFORMANCE_PLACEHOLDER,
        SECTION_I_ADDITIONAL_PLACEHOLDER,
        SECTION_I_CLOSE_PLACEHOLDER
    ].join(' ');

    let directed = [];
    if (Array.isArray(directedComments)) {
        directed = directedComments;
    } else if (typeof directedComments === 'string' && directedComments.trim()) {
        directed = directedComments.split(/\n\s*\n/);
    }
    // An item may be {text, leading}: "Simultaneous report" (ch. 4 para 18b(2))
    // and the DC-occasion reason (ch. 3 para 3b(4)) begin Section I.
    const asItem = d => (d && typeof d === 'object')
        ? { text: String(d.text || '').trim(), leading: Boolean(d.leading) }
        : { text: String(d).trim(), leading: false };
    const items = directed.map(asItem).filter(d => d.text);

    const lines = [];
    items.filter(d => d.leading).forEach(d => lines.push(d.text));
    lines.push(paragraph);
    items.filter(d => !d.leading).forEach(d => lines.push(d.text));
    return lines.join('\n');
}

/**
 * Check Section I text against MCO 1610.7B ch. 4 par. 13c(2). Advisory only.
 * @param {string} text
 * @returns {{type:string, match:string, count:number, cite:string, message:string}[]}
 */
function checkSectionIStyle(text) {
    const src = String(text || '');
    const found = [];
    const add = (type, match, cite, message) => {
        const hit = found.find(f => f.type === type && f.match === match);
        if (hit) { hit.count++; return; }
        found.push({ type, match, count: 1, cite, message });
    };

    const capsRe = /(^|[^A-Za-z0-9])([A-Z]{2,}(?:-[A-Z]{2,})*)(?![A-Za-z0-9])/g;
    let m;
    while ((m = capsRe.exec(src)) !== null) {
        const word = m[2];
        if (word.split('-').every(p => SECTION_I_ACRONYMS.includes(p))) continue;
        add('caps', word, SECTION_I_CITE_FORMAT, 'All-caps word "' + word + '": use normal capitalization.');
    }

    const bang = (src.match(/!/g) || []).length;
    for (let i = 0; i < bang; i++) {
        add('exclamation', '!', SECTION_I_CITE_FORMAT, 'Exclamation mark: do not use exclamation punctuation.');
    }

    const quotes = (src.match(/["“”]/g) || []).length;
    for (let i = 0; i < quotes; i++) {
        add('quotes', '"', SECTION_I_CITE_FORMAT, 'Quotation mark: do not use quotation marks.');
    }

    const supRe = new RegExp('\\b(' + SECTION_I_SUPERLATIVES.join('|') + ')\\b', 'gi');
    while ((m = supRe.exec(src)) !== null) {
        const w = m[1].toLowerCase();
        add('superlative', w, SECTION_I_CITE_SUPERLATIVE, 'Possible superlative "' + w + '": omit superlative adjectives.');
    }

    const holes = src.match(/\[[^[\]]+\]/g) || [];
    holes.forEach(h => add('placeholder', h, 'MCO 1610.7B ch. 4 par. 13',
        'Bracketed fill-in is still present: ' + h + ' Fill it in or delete it.'));
    return found;
}

function renderSectionIStyleCheck() {
    const box = document.getElementById('sectionIStyleCheck');
    const textarea = document.getElementById('sectionITextarea');
    if (!box || !textarea) return;
    const warnings = checkSectionIStyle(textarea.value);
    box.textContent = '';
    box.classList.toggle('has-warnings', warnings.length > 0);
    if (!warnings.length) return;
    const title = document.createElement('div');
    title.className = 'section-i-style-title';
    title.textContent = 'Style check (advisory; does not block)';
    box.appendChild(title);
    const ul = document.createElement('ul');
    warnings.forEach(w => {
        const li = document.createElement('li');
        li.textContent = w.message + (w.count > 1 ? ' (' + w.count + ' times)' : '') + ' [' + w.cite + ']';
        ul.appendChild(li);
    });
    box.appendChild(ul);
}

/**
 * Build Section I text in a style: 'scaffold' (default, bracketed fill-ins) or
 * a canned writer from js/sectionIGenerators.js ('comprehensive', 'concise',
 * 'promotion-focused'). Replaces the text box after a confirm when the RS has
 * edited it.
 * @param {string} [style] The style.
 * @returns {void}
 */
function generateSectionIComment(style) {
    const canned = ['comprehensive', 'concise', 'promotion-focused'];
    const chosen = canned.indexOf(style) !== -1 ? style : 'scaffold';
    const generators = (typeof window !== 'undefined') ? window.FitrepSectionIGenerators : null;
    if (chosen !== 'scaffold' && !generators) return;
    const box = document.getElementById('sectionITextarea');
    const current = box ? box.value.trim() : '';
    if (current && current !== String(generatedSectionI || '').trim() &&
        !confirm('Replace the text in the Section I box with a new one? Your edits will be lost.')) {
        return;
    }
    updateAnalysisDisplay(analyzeTraitEvaluations());
    const directed = (typeof getOrderedDirectedComments === 'function')
        ? getOrderedDirectedComments()
        : ((typeof evaluationMeta === 'object' && evaluationMeta && evaluationMeta.directedComments) || '');
    const comment = chosen === 'scaffold'
        ? buildSectionIScaffold(evaluationResults, directed)
        : generators.generate(chosen, evaluationResults, directed);
    currentGenerationStyle = chosen;
    box.value = comment;
    generatedSectionI = comment;
    updateSectionIWordCount();
    // The old GunnyBot answer was for the old text.
    try { if (window.FitrepAssistantPanel && typeof window.FitrepAssistantPanel.resetField === 'function') window.FitrepAssistantPanel.resetField('sectionI'); } catch (_) { if (typeof logError === 'function') logError(_); }
}

function regenerateWithStyle(style) {
    generateSectionIComment(style);
}

function updateSectionIWordCount() {
    const textarea = document.getElementById('sectionITextarea');
    const counter = document.getElementById('sectionIWordCount');
    if (!textarea || !counter) return;
    const words = textarea.value.trim().split(/\s+/).filter(word => word.length > 0);
    counter.textContent = `${words.length} words, ${textarea.value.length} characters`;
    counter.className = 'word-count-display';
    renderSectionIStyleCheck();
}

// Section I Analysis and Generation Functions
function analyzeTraitEvaluations() {
    const grades = Object.values(evaluationResults).map(r => r.gradeNumber);
    const total = grades.length;
    const average = grades.reduce((sum, grade) => sum + grade, 0) / total;
    const highGrades = grades.filter(g => g >= 6).length; // F and G grades
    const midGrades = grades.filter(g => g >= 4 && g <= 5).length; // D and E grades
    const lowGrades = grades.filter(g => g <= 3).length; // A, B, C grades
    const aGrades = grades.filter(g => g === 1).length; // A grades only
    const bcGrades = grades.filter(g => g >= 2 && g <= 3).length; // B and C grades
    
    // Determine performance tier
    let tier = 'middle';
    if (average >= 5.5 && highGrades >= total * 0.4) {
        tier = 'top';
    } else if (average <= 3.5 || lowGrades >= total * 0.3) {
        tier = 'developing';
    }
    
    return {
        tier,
        average: average.toFixed(2),
        total,
        highGrades,
        midGrades,
        lowGrades,
        aGrades,
        bcGrades,
        percentageHigh: ((highGrades / total) * 100).toFixed(1),
        percentageMid: ((midGrades / total) * 100).toFixed(1),
        percentageLow: ((lowGrades / total) * 100).toFixed(1)
    };
}

function updateAnalysisDisplay(analysis) {
    const statsContainer = document.getElementById('analysisStats');
    const tierDisplay = document.getElementById('performanceTierDisplay');
    
    statsContainer.innerHTML = `
        <div class="stat-box">
            <div class="stat-value">${analysis.average}</div>
            <div class="stat-label">Average Grade</div>
        </div>
        <div class="stat-box">
            <div class="stat-value">${analysis.highGrades}</div>
            <div class="stat-label">F/G Grades</div>
        </div>
        <div class="stat-box">
            <div class="stat-value">${analysis.midGrades}</div>
            <div class="stat-label">D/E Grades</div>
        </div>
        <div class="stat-box">
            <div class="stat-value">${analysis.total}</div>
            <div class="stat-label">Total Traits</div>
        </div>
    `;
    
    tierDisplay.textContent = analysis.tier.charAt(0).toUpperCase() + analysis.tier.slice(1) + ' Performer';
    tierDisplay.className = `performance-tier-display tier-${analysis.tier}`;
    
    // Update the detailed grade groups display
    updateGradeGroupsDisplay(analysis);
    
    // Display validation warnings
    displayValidationWarnings();
}

function updateGradeGroupsDisplay(analysis) {
    const gradeGroupsContainer = document.getElementById('gradeGroupsContainer');
    if (!gradeGroupsContainer) return;
    
    // Get grade details for each group
    const gradeGroups = getGradeGroups();
    
    gradeGroupsContainer.innerHTML = `
        <h4 style="color: #1e3c72; margin-bottom: 15px;">Grade Distribution by Category</h4>
        <div class="grade-groups-grid">
            <div class="grade-group ${gradeGroups.fgGrades.length > 0 ? 'has-grades' : 'no-grades'}">
                <div class="grade-group-header">
                    <span class="grade-group-title">F/G Grades (${gradeGroups.fgGrades.length})</span>
                    <span class="grade-group-subtitle">Outstanding Performance</span>
                </div>
                <div class="grade-group-content">
                    ${gradeGroups.fgGrades.length > 0 ? 
                        gradeGroups.fgGrades.map(item => `
                            <div class="grade-item">
                                <span class="grade-badge grade-${item.grade.toLowerCase()}">${item.grade}</span>
                                <span class="trait-name">${item.section}: ${item.trait}</span>
                            </div>
                        `).join('') : 
                        '<div class="no-grades-message">No grades in this category</div>'
                    }
                </div>
            </div>
            
            <div class="grade-group ${gradeGroups.deGrades.length > 0 ? 'has-grades' : 'no-grades'}">
                <div class="grade-group-header">
                    <span class="grade-group-title">D/E Grades (${gradeGroups.deGrades.length})</span>
                    <span class="grade-group-subtitle">Above Average Performance</span>
                </div>
                <div class="grade-group-content">
                    ${gradeGroups.deGrades.length > 0 ? 
                        gradeGroups.deGrades.map(item => `
                            <div class="grade-item">
                                <span class="grade-badge grade-${item.grade.toLowerCase()}">${item.grade}</span>
                                <span class="trait-name">${item.section}: ${item.trait}</span>
                            </div>
                        `).join('') : 
                        '<div class="no-grades-message">No grades in this category</div>'
                    }
                </div>
            </div>
            
            <div class="grade-group ${gradeGroups.bcGrades.length > 0 ? 'has-grades' : 'no-grades'}">
                <div class="grade-group-header">
                    <span class="grade-group-title">B/C Grades (${gradeGroups.bcGrades.length})</span>
                    <span class="grade-group-subtitle">Average Performance</span>
                </div>
                <div class="grade-group-content">
                    ${gradeGroups.bcGrades.length > 0 ? 
                        gradeGroups.bcGrades.map(item => `
                            <div class="grade-item">
                                <span class="grade-badge grade-${item.grade.toLowerCase()}">${item.grade}</span>
                                <span class="trait-name">${item.section}: ${item.trait}</span>
                            </div>
                        `).join('') : 
                        '<div class="no-grades-message">No grades in this category</div>'
                    }
                </div>
            </div>
            
            <div class="grade-group ${gradeGroups.aGrades.length > 0 ? 'has-grades' : 'no-grades'}">
                <div class="grade-group-header">
                    <span class="grade-group-title">A Grades (${gradeGroups.aGrades.length})</span>
                    <span class="grade-group-subtitle">Below Standards</span>
                </div>
                <div class="grade-group-content">
                    ${gradeGroups.aGrades.length > 0 ? 
                        gradeGroups.aGrades.map(item => `
                            <div class="grade-item">
                                <span class="grade-badge grade-${item.grade.toLowerCase()}">${item.grade}</span>
                                <span class="trait-name">${item.section}: ${item.trait}</span>
                            </div>
                        `).join('') : 
                        '<div class="no-grades-message">No grades in this category</div>'
                    }
                </div>
            </div>
        </div>
    `;
}

function getGradeGroups() {
    const groups = {
        fgGrades: [], // F and G grades
        deGrades: [], // D and E grades  
        bcGrades: [], // B and C grades
        aGrades: []   // A grades
    };
    
    Object.values(evaluationResults).forEach(result => {
        const item = {
            section: result.section,
            trait: result.trait,
            grade: result.grade,
            gradeNumber: result.gradeNumber
        };
        
        if (result.gradeNumber >= 6) { // F and G
            groups.fgGrades.push(item);
        } else if (result.gradeNumber >= 4 && result.gradeNumber <= 5) { // D and E
            groups.deGrades.push(item);
        } else if (result.gradeNumber >= 2 && result.gradeNumber <= 3) { // B and C
            groups.bcGrades.push(item);
        } else if (result.gradeNumber === 1) { // A
            groups.aGrades.push(item);
        }
    });
    
    return groups;
}


// skipSectionI()
function skipSectionI() {
    if (generatedSectionI && confirm('You have generated a Section I comment. Are you sure you want to skip it?')) {
        generatedSectionI = '';
    }
    
    evaluationMeta.sectionIComments = '';
    const sectionICard = document.getElementById('sectionIGenerationCard');
    sectionICard.classList.remove('active');
    sectionICard.style.display = 'none';
    showSummary();
}

// finalizeSectionI()
function finalizeSectionI() {
    const sectionIText = document.getElementById('sectionITextarea').value.trim();
    
    if (sectionIText) {
        evaluationMeta.sectionIComments = sectionIText;
    } else {
        evaluationMeta.sectionIComments = '';
    }
    
    // Update progress indicator
    document.getElementById('progressText').textContent = 'Evaluation Complete';
    const sectionICard = document.getElementById('sectionIGenerationCard');
    sectionICard.classList.remove('active');
    sectionICard.style.display = 'none';
    showSummary();
}

// showSectionIGeneration()
function showSectionIGeneration() {
    // Hide other cards
    document.querySelectorAll('.evaluation-card, .directed-comments-card, .review-card, .summary-card').forEach(card => {
        card.classList.remove('active');
        card.style.display = 'none';
    });

    const sectionICard = document.getElementById('sectionIGenerationCard');
    sectionICard.classList.add('active');
    sectionICard.style.display = 'block';

    // Update progress indicator
    document.getElementById('progressText').textContent = 'Section I Comment Generation';
    try { if (window.FitrepAssistantPanel && typeof window.FitrepAssistantPanel.resetField === 'function') window.FitrepAssistantPanel.resetField('sectionI'); } catch (_) { if (typeof logError === 'function') logError(_); }

    // Initialize the analysis
    const analysis = analyzeTraitEvaluations();
    updateAnalysisDisplay(analysis);
}