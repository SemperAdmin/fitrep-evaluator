/**
 * Evaluation Module: encapsulates evaluation workflow and state to avoid globals.
 * Provides backward-compatible shims so existing inline handlers continue to work.
 */
(function (global) {
    'use strict';

    /**
     * Index of the current trait within the ordered `allTraits` list.
     * @type {number}
     */
    let currentTraitIndex = 0;

    /**
     * Active evaluation grade letter for the current trait (A–G).
     * @type {string}
     */
    let currentEvaluationLevel = 'B';

    /**
     * Accumulated evaluation results keyed by trait key.
     * Each entry stores selected grade and justification.
     * @type {Record<string, {grade: string, justification: string}>}
     */
    let evaluationResults = {};

    /**
     * Ordered list of trait definitions used by the evaluation UI.
     * @type {Array<object>}
     */
    let allTraits = [];

    /**
     * Whether Reporting Senior section (H) should be included.
     * @type {boolean}
     */
    let isReportingSenior = false;

    /**
     * Pending evaluation state awaiting confirmation in re-evaluation flow.
     * @type {object|null}
     */
    let pendingEvaluation = null;

    /**
     * Metadata for the current evaluation (Marine name, rank, dates, evaluator, occasion).
     * @type {object}
     */
    let evaluationMeta = {};

    /**
     * Whether the UI is currently showing the review screen.
     * @type {boolean}
     */
    let isInReviewMode = false;

    /**
     * Trait currently being re-evaluated, if any.
     * @type {object|null}
     */
    let traitBeingReevaluated = null;

    /**
     * Anchor indicating where to return after re-evaluation completes.
     * @type {string|null}
     */
    let reevaluationReturnTo = null;

// Safely split a composite trait key like "E_effectiveness_under_stress"
function splitTraitKey(compositeKey) {
    const idx = String(compositeKey).indexOf('_');
    if (idx === -1) return [String(compositeKey), ''];
    const sectionKey = compositeKey.slice(0, idx);
    const traitKeyPart = compositeKey.slice(idx + 1);
    return [sectionKey, traitKeyPart];
}

// Helper Functions (defined first)
function getSectionProgress(sectionKey) {
    const sectionTraits = allTraits.filter(trait => trait.sectionKey === sectionKey);
    const completedInSection = sectionTraits.filter((trait, index) => {
        const traitIndex = allTraits.findIndex(t => t.sectionKey === trait.sectionKey && t.traitKey === trait.traitKey);
        return traitIndex < currentTraitIndex;
    }).length;
    
    const currentInSection = sectionTraits.findIndex(trait => {
        const traitIndex = allTraits.findIndex(t => t.sectionKey === trait.sectionKey && t.traitKey === trait.traitKey);
        return traitIndex === currentTraitIndex;
    }) + 1;
    
    return {
        current: currentInSection,
        total: sectionTraits.length,
        completed: completedInSection
    };
}

function getSectionInfo(sectionKey) {
    const sectionDetails = {
        'D': {
            description: "Mission Accomplishment evaluates how effectively the Marine performs their primary duties and responsibilities.",
            importance: "This section focuses on technical competence and job performance - the foundation of military effectiveness."
        },
        'E': {
            description: "Individual Character assesses the Marine's personal integrity, moral courage, and resilience under pressure.",
            importance: "Character traits are fundamental to military service and leadership at every level."
        },
        'F': {
            description: "Leadership evaluates the Marine's ability to lead, develop, and care for subordinates while setting the example.",
            importance: "Leadership capabilities are essential for career progression and unit effectiveness."
        },
        'G': {
            description: "Intellect and Wisdom measures the Marine's decision-making ability, judgment, and commitment to professional development.",
            importance: "Intellectual growth and sound judgment are critical for increased responsibility and complex missions."
        },
        'H': {
            description: "Evaluation Responsibilities assesses how well this Marine conducts performance evaluations of their subordinates.",
            importance: "Fair and accurate evaluation of others is a key leadership responsibility for senior Marines."
        }
    };
    
    return sectionDetails[sectionKey] || { description: "", importance: "" };
}

// MCO 1610.7B anchors each attribute's PARS at B, D, and F only. C and E are
// intermediate boxes with NO descriptive text in the order; whether a mark is
// "average" is each RS's individual marking philosophy, so no evaluative
// wording is invented here. (docs/MCO_1610.7B.md:3056-3065, 3187-3214)
const GRADE_SCALE_LABELS = {
    A: 'Unacceptable performance. An "A" mark is adverse and requires written justification',
    B: 'Meets the standard in this attribute\'s "B" word picture',
    C: 'Exceeds the "B" standard but does not meet the "D" standard (the order defines no word picture for "C")',
    D: 'Meets the standard in this attribute\'s "D" word picture',
    E: 'Exceeds the "D" standard but does not meet the "F" standard (the order defines no word picture for "E")',
    F: 'Meets the standard in this attribute\'s "F" word picture',
    G: 'Surpasses the "F" standard; a truly extraordinary level of performance rarely observed. Requires significant written justification'
};

function getGradeMeaning(grade) {
    return GRADE_SCALE_LABELS[grade] || '';
}

function getRemainingsSections() {
    const remainingTraits = allTraits.slice(currentTraitIndex + 1);
    const sectionsLeft = [...new Set(remainingTraits.map(t => t.sectionTitle))];
    
    if (sectionsLeft.length === 0) {
        return "Final trait in evaluation";
    } else if (sectionsLeft.length === 1) {
        return `Next: ${sectionsLeft[0]}`;
    } else {
        return `Remaining: ${sectionsLeft.slice(0, 2).join(', ')}${sectionsLeft.length > 2 ? ` +${sectionsLeft.length - 2} more` : ''}`;
    }
}

function updateProgress() {
    const progress = (currentTraitIndex / allTraits.length) * 100;
    document.getElementById('progressFill').style.width = progress + '%';
    
    if (currentTraitIndex < allTraits.length && !isInReviewMode) {
        const currentTrait = allTraits[currentTraitIndex];
        const sectionProgress = getSectionProgress(currentTrait.sectionKey);
        document.getElementById('progressText').textContent = 
            `${currentTrait.sectionTitle}: ${currentTrait.name} (${sectionProgress.current} of ${sectionProgress.total} in section)`;
    } else if (isInReviewMode) {
        document.getElementById('progressText').textContent = 'Review and Edit Evaluations';
    } else {
        document.getElementById('progressText').textContent = 'Directed Comments Selection';
    }
}

// Main Functions
// startEvaluation()
/**
 * Hard consent gate. The ToS overlay is presentational and can be removed from
 * the console, so enforce acceptance at the point of action. Re-presents the
 * gate when consent is missing.
 * @returns {boolean} True when Terms of Service have been accepted.
 */
function requireLegalConsent() {
    let accepted = false;
    try {
        accepted = !!(typeof global.getLegalConsentState === 'function'
            && global.getLegalConsentState().termsAccepted);
    } catch (_) { accepted = false; }
    if (!accepted) {
        try {
            if (typeof global.alert === 'function') {
                global.alert('You must accept the Terms of Service before using the evaluator.');
            }
        } catch (_) { if (typeof logError === "function") logError(_); }
        // Re-present the gate if the consent module exposes a hook.
        try {
            if (typeof global.showTermsOfServiceGate === 'function') {
                global.showTermsOfServiceGate();
            }
        } catch (_) { if (typeof logError === "function") logError(_); }
    }
    return accepted;
}

function startEvaluation() {
    if (!requireLegalConsent()) return;
    try { if (window.FitrepAssistantPanel && typeof window.FitrepAssistantPanel.resetAll === 'function') window.FitrepAssistantPanel.resetAll(); } catch (_) { if (typeof logError === 'function') logError(_); }
    const marineName = document.getElementById('marineNameInput').value.trim();
    const fromDate = document.getElementById('fromDateInput').value;
    const toDate = document.getElementById('toDateInput').value;
    const selection = document.getElementById('reportingSeniorSelect').value;
    // The visible Reporting Senior field is evaluatorCombinedInput ("rank name"); the
    // hidden evaluatorNameInput only carries a restored draft's value.
    const combinedEl = document.getElementById('evaluatorCombinedInput');
    const evaluatorName = document.getElementById('evaluatorNameInput').value.trim()
        || (combinedEl ? combinedEl.value.trim() : '');
    const marineRank = document.getElementById('marineRankSelect') ? document.getElementById('marineRankSelect').value : '';
    // New: capture occasion type selected in setup
    const occasionType = document.getElementById('evaluationOccasionSetup') 
        ? document.getElementById('evaluationOccasionSetup').value 
        : '';

    if (!marineName || !fromDate || !toDate || !selection || !marineRank || !occasionType) {
        alert('Please complete Marine info, dates, rank, and occasion before beginning the evaluation.');
        return;
    }

    // The period must run forward. Dates are YYYY-MM-DD, which compare as text.
    if (toDate < fromDate) {
        alert('The reporting period end date must be on or after the start date.');
        return;
    }
    // MCO 1610.7B ch.3 para 5c (docs/MCO_1610.7B.md:1598-1600) and the Section I
    // block-by-block guidance (docs/MCO_1610.7B.md:4897-4898): a report covering
    // 89 days or less is an exception, and the RS must indicate and explain it.
    // A warning only: the RS may continue.
    const periodDays = Math.round((Date.parse(toDate + 'T00:00:00Z') - Date.parse(fromDate + 'T00:00:00Z')) / 86400000) + 1;
    if (periodDays <= 89) {
        const proceed = confirm('This reporting period is ' + periodDays + ' days. MCO 1610.7B requires the RS to indicate and explain, in Section I, an observed report covering 89 days or less as an exception (ch. 3 para 5c; Section I guidance), with a directed comment where applicable. Continue?');
        if (!proceed) return;
    }

    // Rank/occasion rules per MCO 1610.7B ch.3 (docs/MCO_1610.7B.md:1185-1220,1454-1461,1508-1511)
    try {
        const fvc = global.FormValidationCore;
        if (fvc && typeof fvc.validateRankOccasion === 'function') {
            const ruleCheck = fvc.validateRankOccasion(marineRank, occasionType);
            if (!ruleCheck.valid) { alert(ruleCheck.message); return; }
        }
    } catch (_) { if (typeof logError === 'function') logError(_); }

    // Update evaluationMeta properties instead of reassigning to preserve object reference
    // Clear existing properties first
    for (const key in evaluationMeta) {
        delete evaluationMeta[key];
    }
    // Set new properties
    Object.assign(evaluationMeta, {
        marineName,
        marineRank, // capture selected rank
        fromDate,
        toDate,
        evaluatorName,
        // Whether Section H applies. When false the summary and export say N/O.
        sectionHApplies: selection === 'yes',
        // New: store occasion in evaluationMeta
        occasionType
    });
    
    isReportingSenior = (selection === 'yes');
    initializeTraits();
    // No traits loaded (missing or broken trait data). initializeTraits has
    // already shown the error toast. Stay on setup rather than hiding it and
    // rendering an empty list, which opened a blank review screen.
    if (allTraits.length === 0) return;
    // The setup values now live in evaluationMeta, so the setup form holds no
    // unsaved changes. Without this, Begin Evaluation asked "Navigate anyway?"
    // and Cancel left a blank page.
    try { if (global.UIStates && typeof global.UIStates.clearDirty === 'function') global.UIStates.clearDirty(); } catch (_) { if (typeof logError === 'function') logError(_); }
    
    const setupEl = document.getElementById('setupCard');
    if (setupEl) setupEl.style.display = 'none';
    const howItWorksEl = document.getElementById('howItWorksCard');
    if (howItWorksEl) howItWorksEl.style.display = 'none';
    const dataWarningEl = document.getElementById('dataWarning');
    if (dataWarningEl) dataWarningEl.style.display = 'none';
    
    // Ensure the evaluation UI becomes visible
    try {
        if (typeof jumpToStep === 'function' && typeof STEPS !== 'undefined') {
            jumpToStep(STEPS.evaluation);
        } else {
            const container = document.getElementById('evaluationContainer');
            if (container) {
                container.style.display = 'block';
            }
            renderCurrentTrait();
        }
    } catch {
        const container = document.getElementById('evaluationContainer');
        if (container) container.style.display = 'block';
        renderCurrentTrait();
    }
    
    updateProgress();
    renderCurrentTrait();
}

/**
 * Live UX: disable occasion <option>s not allowed for the selected rank
 * per MCO 1610.7B ch. 3. Rank empty/unknown => allowed null => all enabled.
 * If the current selection becomes disabled, reset it and warn the user.
 */
function syncOccasionAvailability() {
    try {
        const rankEl = document.getElementById('marineRankSelect');
        const occEl = document.getElementById('evaluationOccasionSetup');
        if (!occEl) return;
        const rank = rankEl ? rankEl.value : '';
        const fvc = global.FormValidationCore;
        const allowed = fvc && typeof fvc.getAllowedOccasions === 'function'
            ? fvc.getAllowedOccasions(rank)
            : null;
        const prevValue = occEl.value;
        for (const opt of occEl.options) {
            if (opt.value === '') continue;
            opt.disabled = allowed ? allowed.indexOf(opt.value) === -1 : false;
        }
        if (prevValue && allowed && allowed.indexOf(prevValue) === -1) {
            occEl.value = '';
            const check = fvc && typeof fvc.validateRankOccasion === 'function'
                ? fvc.validateRankOccasion(rank, prevValue)
                : null;
            if (check && check.message) showToast(check.message, 'warning');
        }
        // Section H applies to reporting officials; enlisted are normally N/O.
        const note = document.getElementById('sectionHEnlistedNote');
        if (note) note.hidden = !/^(Pvt|PFC|LCpl|Cpl|Sgt|SSgt|GySgt|MSgt|1stSgt|MGySgt|SgtMaj)$/.test(rank);
    } catch (_) { if (typeof logError === 'function') logError(_); }
}

function initializeTraits() {
    // Clear array without reassigning to preserve object reference
    allTraits.length = 0;

    // Validate firepData exists and has required structure
    if (typeof firepData === 'undefined' || !firepData) {
        console.error('firepData is not defined. Ensure data.js is loaded before evaluation.js');
        showToast('Error loading evaluation data. Please refresh the page.', 'error');
        return;
    }

    if (!firepData.sections || typeof firepData.sections !== 'object') {
        console.error('firepData.sections is missing or invalid.');
        showToast('Error loading trait sections. Please refresh the page.', 'error');
        return;
    }

    // Required sections for evaluation
    const requiredSections = ['D', 'E', 'F', 'G'];
    const missingSections = requiredSections.filter(key => !firepData.sections[key]);

    if (missingSections.length > 0) {
        console.error('Missing required sections:', missingSections);
        showToast(`Missing evaluation sections: ${missingSections.join(', ')}. Please refresh.`, 'error');
        return;
    }

    // Initialize traits from each section
    requiredSections.forEach(sectionKey => {
        const section = firepData.sections[sectionKey];

        if (section && section.traits && typeof section.traits === 'object') {
            Object.keys(section.traits).forEach(traitKey => {
                const traitData = section.traits[traitKey];
                if (traitData && traitData.name) {
                    allTraits.push({
                        sectionKey,
                        traitKey,
                        sectionTitle: section.title || `Section ${sectionKey}`,
                        ...traitData
                    });
                }
            });
        }
    });

    // Add Section H if user is a Reporting Senior
    if (isReportingSenior) {
        const sectionH = firepData.sections.H;
        if (sectionH && sectionH.traits && typeof sectionH.traits === 'object') {
            Object.keys(sectionH.traits).forEach(traitKey => {
                const traitData = sectionH.traits[traitKey];
                if (traitData && traitData.name) {
                    allTraits.push({
                        sectionKey: 'H',
                        traitKey,
                        sectionTitle: sectionH.title || 'Section H',
                        ...traitData
                    });
                }
            });
        }
    }

    // Validate at least some traits were loaded
    if (allTraits.length === 0) {
        console.error('No traits were loaded from firepData');
        showToast('No evaluation traits found. Please refresh the page.', 'error');
        return;
    }

    console.log(`Initialized ${allTraits.length} traits for evaluation`);
}

function renderCurrentTrait() {
    const container = document.getElementById('evaluationContainer');
    
    if (currentTraitIndex >= allTraits.length && !traitBeingReevaluated) {
        container.innerHTML = '';
        showReviewScreen();
        return;
    }

    const trait = traitBeingReevaluated || allTraits[currentTraitIndex];
    
    
    // Use trait-specific grade description, fallback to generic if not available
    let gradeDescription = '';
    if (trait.gradeDescriptions && trait.gradeDescriptions[currentEvaluationLevel]) {
        gradeDescription = trait.gradeDescriptions[currentEvaluationLevel];
    } else {
        // Fallback to generic descriptions
        gradeDescription = firepData.gradeDescriptions[currentEvaluationLevel]?.description || 'Grade description not available';
    }
    
    const isAtA = currentEvaluationLevel === 'A';
    const sectionProgress = getSectionProgress(trait.sectionKey);
    const sectionInfo = getSectionInfo(trait.sectionKey);

    const safeSectionTitle = escapeHtml(trait.sectionTitle);
    const safeSectionDesc = escapeHtml(sectionInfo.description);
    const safeSectionImportance = escapeHtml(sectionInfo.importance);
    const safeTraitName = escapeHtml(trait.name);
    const safeTraitDescription = escapeHtml(trait.description);
    const safeGradeDescription = escapeHtml(gradeDescription);

    // Generate completed traits accordion (only if not re-evaluating)
    const accordionHTML = traitBeingReevaluated ? '' : renderCompletedTraitsAccordion();

    container.innerHTML = `
        ${accordionHTML}
        <div class="evaluation-card active">
            <div class="section-context">
                <div class="section-header">
                    <div class="section-title">${safeSectionTitle}</div>
                    <div class="section-progress">
                        <span class="section-progress-text">Trait ${sectionProgress.current} of ${sectionProgress.total}</span>
                        <div class="section-progress-bar">
                            <div class="section-progress-fill" style="width: ${(sectionProgress.completed / sectionProgress.total) * 100}%"></div>
                        </div>
                    </div>
                </div>
                <div class="section-description">${safeSectionDesc}</div>
                <div class="section-importance">${safeSectionImportance}</div>
            </div>

            <div class="trait-context">
                <div class="trait-header">
                    <div class="trait-subtitle">${safeTraitName}</div>
                    <div class="trait-description">${safeTraitDescription}</div>
                </div>
            </div>

            <div class="grade-display ${getGradeClass(currentEvaluationLevel)}">
                <div class="grade-description">${safeGradeDescription}</div>
            </div>

            <div class="evaluation-guidance">
                <div class="guidance-question">Does this Marine's performance in <strong>${safeTraitName}</strong> meet this standard?</div>
            </div>

            <div class="action-buttons">
                <button class="btn btn-does-not-meet" data-action="grade-action" data-grade="does-not-meet"
                        ${isAtA ? 'disabled' : ''}>
                    <span class="button-label">Does Not Meet</span>
                    <span class="button-description">Select lower standard</span>
                </button>
                <button class="btn btn-meets" data-action="grade-action" data-grade="meets">
                    <span class="button-label">Meets</span>
                    <span class="button-description">Assign this grade</span>
                </button>
                <button class="btn btn-surpasses" data-action="grade-action" data-grade="surpasses">
                    <span class="button-label">Surpasses</span>
                    <span class="button-description">Try higher standard</span>
                </button>
            </div>

            <div class="navigation-helper">
                <div class="overall-progress">
                    <span>Overall Progress: ${currentTraitIndex + 1} of ${allTraits.length} traits</span>
                    <div class="remaining-sections">${getRemainingsSections()}</div>
                </div>
            </div>
        </div>
    `;
}

function getGradeClass(grade) {
    const gradeClasses = {
        'A': 'adverse',
        'B': 'below-standards',
        'C': 'below-standards',
        'D': 'acceptable',
        'E': 'acceptable',
        'F': 'excellent',
        'G': 'excellent'
    };
    return gradeClasses[grade] || 'acceptable';
}

// PoC: accordion state held in module-level memory only. No sessionStorage.
// State resets on page reload, which is acceptable under the PoC charter.
let __pocAccordionState = {};

/**
 * Get accordion state from in-memory cache.
 * @returns {Object} Object mapping section titles to open state (true/false)
 */
function getAccordionState() {
    return __pocAccordionState;
}

/**
 * Save accordion state to in-memory cache.
 * @param {string} sectionTitle - The section title
 * @param {boolean} isOpen - Whether the section is open
 */
function saveAccordionState(sectionTitle, isOpen) {
    __pocAccordionState[sectionTitle] = isOpen;
}

/**
 * Renders the completed traits accordion showing all previously evaluated traits.
 * Groups traits by section - each section is a collapsible accordion item.
 * Persists open/closed state in sessionStorage.
 * @returns {string} HTML string for the accordion component
 */
function renderCompletedTraitsAccordion() {
    const completedKeys = Object.keys(evaluationResults);
    if (completedKeys.length === 0) {
        return ''; // No completed traits yet
    }

    // Get saved accordion state
    const accordionState = getAccordionState();

    // Group results by section
    const sectionGroups = {};
    completedKeys.forEach(key => {
        const result = evaluationResults[key];
        const sectionTitle = result.section || 'Unknown Section';
        if (!sectionGroups[sectionTitle]) {
            sectionGroups[sectionTitle] = [];
        }
        sectionGroups[sectionTitle].push({ key, ...result });
    });

    // Build accordion HTML - each section is a collapsible item
    let accordionHTML = '<div class="completed-traits-accordion">';
    let sectionIndex = 0;

    Object.keys(sectionGroups).forEach(sectionTitle => {
        const traits = sectionGroups[sectionTitle];
        const sectionId = `accordion-section-${sectionIndex}`;
        const safeSectionTitle = escapeHtml(sectionTitle);
        const traitCount = traits.length;

        // Check if this section was previously open
        const isOpen = accordionState[sectionTitle] === true;
        const checkedAttr = isOpen ? 'checked' : '';
        const ariaExpanded = isOpen ? 'true' : 'false';

        // Build traits list HTML for this section
        let traitsHTML = '';
        traits.forEach(trait => {
            const safeTraitName = escapeHtml(trait.trait || '');
            const safeJustification = trait.justification
                ? escapeHtml(trait.justification)
                : '<em>No justification provided</em>';

            // Show only the Reporting Senior's own input (trait + justification).
            // The grade is deliberately not revealed before the summary.
            traitsHTML += `
                <div class="accordion-trait-item">
                    <div class="accordion-trait-row">
                        <span class="accordion-trait-name">${safeTraitName}</span>
                    </div>
                    <div class="accordion-trait-justification">${safeJustification}</div>
                    <button class="accordion-edit-btn" data-trait-key="${trait.key}">
                        <svg class="icon icon--sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        <span>Re-evaluate</span>
                    </button>
                </div>
            `;
        });

        // Section as accordion item with ARIA attributes for accessibility
        // Saves state to sessionStorage when toggled
        const contentId = `${sectionId}-content`;
        accordionHTML += `
            <div class="accordion-item">
                <input type="checkbox" id="${sectionId}" aria-hidden="true" ${checkedAttr}
                       data-action="accordion-toggle" data-accordion-title="${safeSectionTitle}">
                <label for="${sectionId}" class="accordion-header accordion-section-header"
                       role="button"
                       aria-expanded="${ariaExpanded}"
                       aria-controls="${contentId}"
                       tabindex="0"
                       data-keyactivate>
                    <div class="accordion-header-content">
                        <span class="accordion-section-title">${safeSectionTitle}</span>
                        <span class="accordion-trait-count">${traitCount} trait${traitCount !== 1 ? 's' : ''}</span>
                    </div>
                    <span class="accordion-icon" aria-hidden="true">›</span>
                </label>
                <div class="accordion-content" id="${contentId}" role="region" aria-labelledby="${sectionId}">
                    ${traitsHTML}
                </div>
            </div>
        `;
        sectionIndex++;
    });

    accordionHTML += '</div>';
    return accordionHTML;
}

function handleGradeAction(action) {
    const trait = traitBeingReevaluated || allTraits[currentTraitIndex];
    let selectedGrade = currentEvaluationLevel;
    
    switch(action) {
        case 'does-not-meet':
            if (currentEvaluationLevel === 'B') selectedGrade = 'A';
            else if (currentEvaluationLevel === 'D') selectedGrade = 'C';
            else if (currentEvaluationLevel === 'F') selectedGrade = 'E';
            finalizeTrait(selectedGrade);
            break;
            
        case 'meets':
            finalizeTrait(currentEvaluationLevel);
            break;
            
        case 'surpasses':
            if (currentEvaluationLevel === 'B') {
                currentEvaluationLevel = 'D';
                renderCurrentTrait();
            } else if (currentEvaluationLevel === 'D') {
                currentEvaluationLevel = 'F';
                renderCurrentTrait();
            } else if (currentEvaluationLevel === 'F') {
                finalizeTrait('G');
            }
            break;
    }
}

function finalizeTrait(grade) {
    const trait = traitBeingReevaluated || allTraits[currentTraitIndex];
    
    pendingEvaluation = {
        trait: trait,
        grade: grade,
        gradeNumber: getGradeNumber(grade)
    };
    
    showJustificationModal();
}

function showJustificationModal() {
    const modal = document.getElementById('justificationModal');
    // The dialog is reused for every trait: open GunnyBot's answer fresh each time.
    try { if (window.FitrepAssistantPanel && typeof window.FitrepAssistantPanel.resetField === 'function') window.FitrepAssistantPanel.resetField('justification'); } catch (_) { if (typeof logError === 'function') logError(_); }
    const trait = pendingEvaluation.trait;
    
    document.getElementById('justificationTitle').textContent = 
        `${trait.sectionTitle}: ${trait.name}`;
    
    // Pre-fill with existing justification if re-evaluating
    const existingKey = `${trait.sectionKey}_${trait.traitKey}`;
    const existingJustification = evaluationResults[existingKey]?.justification || '';
    document.getElementById('justificationText').value = existingJustification;

    // PoC: voice button removed. No reset block.

    updateWordCount();
    try {
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        try {
            modal.style.display = 'flex';
            modal.style.position = 'fixed';
            modal.style.top = '0';
            modal.style.left = '0';
            modal.style.width = '100%';
            modal.style.height = '100%';
            modal.style.alignItems = 'center';
            modal.style.justifyContent = 'center';
        } catch (_) { if (typeof logError === "function") logError(_); }
        if (window.ModalController) {
            window.ModalController.register('justificationModal', { labelledBy: 'justificationTitle', describedBy: 'justificationDesc', focusFirst: '#justificationText' });
            window.ModalController.openById('justificationModal');
        } else if (window.A11y) {
            A11y.openDialog(modal, { labelledBy: 'justificationTitle', describedBy: 'justificationDesc', focusFirst: '#justificationText' });
        }
    } catch (_) {
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
        try {
            modal.style.display = 'flex';
            modal.style.position = 'fixed';
            modal.style.top = '0';
            modal.style.left = '0';
            modal.style.width = '100%';
            modal.style.height = '100%';
            modal.style.alignItems = 'center';
            modal.style.justifyContent = 'center';
        } catch (_) { if (typeof logError === "function") logError(_); }
    }
    document.getElementById('justificationText').focus();
}

function saveJustification() {
    if (!requireLegalConsent()) return;
    const justificationText = document.getElementById('justificationText').value.trim();

    if (!justificationText) {
        alert('Please provide justification for this marking before continuing.');
        return;
    }

    const trait = pendingEvaluation.trait;
    
    evaluationResults[`${trait.sectionKey}_${trait.traitKey}`] = {
        section: trait.sectionTitle,
        trait: trait.name,
        grade: pendingEvaluation.grade,
        gradeNumber: pendingEvaluation.gradeNumber,
        justification: justificationText
    };
    
    // PoC: voice module removed. Voice cleanup blocks no longer needed.

    const modal = document.getElementById('justificationModal');
    try { if (window.ModalController) window.ModalController.closeById('justificationModal'); } catch (_) { if (typeof logError === "function") logError(_); }
    try { if (window.ModalController) window.ModalController.closeById('reevaluateModal'); } catch (_) { if (typeof logError === "function") logError(_); }
    if (window.A11y) try { A11y.closeDialog(modal); } catch (_) { if (typeof logError === "function") logError(_); }
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    try { modal.style.display = 'none'; } catch (_) { if (typeof logError === "function") logError(_); }
    try {
        document.querySelectorAll('.sa-modal-backdrop[data-modal-id="justificationModal"]').forEach(b => { if (b && b.parentNode) b.parentNode.removeChild(b); });
    } catch (_) { if (typeof logError === "function") logError(_); }
    pendingEvaluation = null;

    // Handle post-save navigation
    if (traitBeingReevaluated) {
        const returnTo = reevaluationReturnTo || 'review';
        // Clear re-evaluation state
        traitBeingReevaluated = null;
        reevaluationReturnTo = null;
        currentEvaluationLevel = 'B';
        document.getElementById('evaluationContainer').innerHTML = '';

        // Check if we're still in initial evaluation flow (not all traits completed)
        // Find the next uncompleted trait
        const nextUncompletedIndex = allTraits.findIndex((t, idx) => {
            const key = `${t.sectionKey}_${t.traitKey}`;
            return !evaluationResults[key];
        });

        // If there are still uncompleted traits, continue with evaluation flow
        if (nextUncompletedIndex !== -1) {
            currentTraitIndex = nextUncompletedIndex;
            updateProgress();
            renderCurrentTrait();
            return;
        }

        // All traits completed - route based on returnTo
        if (returnTo === 'directedComments') {
            try {
                if (typeof jumpToStep === 'function' && typeof STEPS !== 'undefined') {
                    jumpToStep(STEPS.comments);
                } else {
                    showDirectedCommentsScreen();
                }
            } catch (_) {
                showDirectedCommentsScreen();
            }
        } else {
            showReviewScreen();
        }
    } else {
        // Continue with normal flow
        currentTraitIndex++;
        currentEvaluationLevel = 'B';
        updateProgress();
        renderCurrentTrait();
    }
}

function cancelJustification() {
    // PoC: voice module removed. Voice cleanup blocks no longer needed.

    const modal = document.getElementById('justificationModal');
    try {
        if (window.ModalController) {
            window.ModalController.closeById('justificationModal');
        } else {
            if (window.A11y) try { A11y.closeDialog(modal); } catch (_) { if (typeof logError === "function") logError(_); }
            modal.classList.remove('active');
            modal.setAttribute('aria-hidden', 'true');
            try { modal.style.display = 'none'; } catch (_) { if (typeof logError === "function") logError(_); }
        }
    } catch (_) {
        if (window.A11y) try { A11y.closeDialog(modal); } catch (_) { if (typeof logError === "function") logError(_); }
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
        try { modal.style.display = 'none'; } catch (_) { if (typeof logError === "function") logError(_); }
    }
    try {
        document.querySelectorAll('.sa-modal-backdrop[data-modal-id="justificationModal"]').forEach(b => { if (b && b.parentNode) b.parentNode.removeChild(b); });
    } catch (_) { if (typeof logError === "function") logError(_); }
    pendingEvaluation = null;
}

// showReviewScreen()
function showReviewScreen() {
    isInReviewMode = true;
    updateProgress();
    
    // Hide all other cards (remove active and inline display)
    document.querySelectorAll('.evaluation-card, .directed-comments-card, .section-i-generation-card, .summary-card').forEach(card => {
        card.classList.remove('active');
        card.style.display = 'none';
    });
    
    // Show review card
    const reviewCard = document.getElementById('reviewCard');
    reviewCard.classList.add('active');
    reviewCard.style.display = 'block';
    
    // Populate review content
    populateReviewScreen();
}

// populateReviewScreen()
function populateReviewScreen() {
    const reviewGrid = document.getElementById('reviewGrid');
    if (!reviewGrid) {
        console.warn('Review grid not found in DOM.');
        return;
    }

    // Group results by section
    const sectionGroups = {};
    Object.keys(evaluationResults).forEach(key => {
        const result = evaluationResults[key] || {};
        const sectionTitle = result.section || 'Unknown Section';
        if (!sectionGroups[sectionTitle]) sectionGroups[sectionTitle] = [];
        sectionGroups[sectionTitle].push({ key, ...result });
    });

    // Render
    reviewGrid.innerHTML = '';

    // Recompute adverse designation from current state on every render so the
    // banner self-clears when an 'A' is regraded (no stored flag).
    try {
        const notice = document.getElementById('adverseNoticeReview');
        if (notice && typeof getAdverseFindings === 'function') {
            const f = getAdverseFindings();
            notice.hidden = !f.isAdverse;
            notice.textContent = f.isAdverse ? buildAdverseNoticeText(f) : '';
        }
    } catch (_) { if (typeof logError === 'function') logError(_); }

    const sections = Object.keys(sectionGroups);
    if (sections.length === 0) {
        reviewGrid.innerHTML = `
            <div class="empty-state">
                <p>No completed trait evaluations yet.</p>
                <p>Finish evaluating traits to see an overview here.</p>
            </div>
        `;
        return;
    }

    sections.forEach(sectionTitle => {
        const traits = sectionGroups[sectionTitle];
         const traitsHTML = traits.map(trait => {
            const fullText = String(trait.justification || '').trim();

            const safeTraitName = escapeHtml(trait.trait);
            const safeJustification = fullText ? nl2br(fullText) : '<em>No justification provided</em>';
            const adverseClass = (trait.grade === 'A') ? ' review-trait-item--adverse' : '';

             return `
                 <div class="review-trait-item${adverseClass}" id="review-item-${trait.key}">
                     <div class="review-trait-header">
                         <div class="review-trait-name">${safeTraitName}</div>
                     </div>
                     <div class="review-trait-justification" style="white-space: pre-line;">
                         ${safeJustification} 
                     </div> 
                     <div class="button-row" style="margin-top: 10px;"> 
                         <button class="btn btn-meets" data-action="edit-trait" data-trait-key="${trait.key}">Re-evaluate Trait</button>
                     </div> 
                 </div> 
             `; 
        }).join('');

        const sectionDiv = document.createElement('div');
        sectionDiv.className = 'review-section';
        const safeSectionTitle = escapeHtml(sectionTitle);
        sectionDiv.innerHTML = `
            <div class="review-section-title">${safeSectionTitle}</div>
            <div class="review-traits">${traitsHTML}</div>
        `;
        reviewGrid.appendChild(sectionDiv);
    });
}

function getGradeDescription(grade) {
    return GRADE_SCALE_LABELS[grade] || 'Grade description not available';
}

function editTrait(traitKey) {
    // Find the trait in allTraits
    const [sectionKey, traitKeyPart] = splitTraitKey(traitKey);
    const trait = allTraits.find(t => t.sectionKey === sectionKey && t.traitKey === traitKeyPart);
    
    if (!trait) {
        console.error('Trait not found:', traitKey);
        return;
    }
    
    // Show re-evaluation modal first
    showReevaluationModal(trait, traitKey);
}

function editJustification(traitKey) {
    // Parse keys and locate trait
    const [sectionKey, traitKeyPart] = splitTraitKey(String(traitKey));
    const trait = allTraits.find(t => t.sectionKey === sectionKey && t.traitKey === traitKeyPart);
    if (!trait) {
        console.error('Trait not found for editJustification:', traitKey);
        return;
    }
    const existing = evaluationResults[traitKey] || {};
    // Seed pendingEvaluation with current grade to reuse the justification modal
    pendingEvaluation = {
        trait,
        grade: existing.grade || 'B',
        gradeNumber: existing.gradeNumber || 0
    };
    // Ensure we return to review after saving
    traitBeingReevaluated = trait;
    showJustificationModal();
}

function showReevaluationModal(trait, traitKey) {
    const modal = document.getElementById('reevaluateModal');
    const currentResult = evaluationResults[traitKey];
    
    // Set modal content
    document.getElementById('reevaluateTitle').textContent = `${trait.sectionTitle}: ${trait.name}`;
    
    // Display current evaluation without showing the grade
    const currentEvalDisplay = document.getElementById('currentEvalDisplay');
    const displayHtml = `
        <div style="display: flex; justify-content: center; align-items: center; gap: 20px; margin: 15px 0;">
            <div class="grade-display" style="padding: 15px; margin: 0;">
                <strong>Current Evaluation</strong>
            </div>
        </div>
    `;
    try { if (window.Rendering) window.Rendering.renderHTML(currentEvalDisplay, displayHtml); else currentEvalDisplay.innerHTML = displayHtml; } catch(_) { currentEvalDisplay.innerHTML = displayHtml; }

    // Current standard intentionally hidden: do not reveal the grade before the
    // summary. Only the Reporting Senior's own justification (below) is shown.
    const currentEvalCriteria = document.getElementById('currentEvalCriteria');
    if (currentEvalCriteria) currentEvalCriteria.innerHTML = '';
    
    // Display current justification
    const currentEvalJustification = document.getElementById('currentEvalJustification');
    currentEvalJustification.textContent = currentResult.justification;
    
    // Store trait info for re-evaluation
    modal.dataset.traitKey = traitKey;
    modal.dataset.sectionKey = trait.sectionKey;
    modal.dataset.traitKeyPart = trait.traitKey;
    
    try {
        if (window.ModalController) {
            window.ModalController.register('reevaluateModal', { labelledBy: 'reevaluateTitle', describedBy: 'reevaluateDesc', focusFirst: '.reevaluate-buttons .btn-meets' });
            window.ModalController.openById('reevaluateModal');
        } else {
            modal.classList.add('active');
            modal.setAttribute('aria-hidden', 'false');
            if (window.A11y) A11y.openDialog(modal, { labelledBy: 'reevaluateTitle', describedBy: 'reevaluateDesc', focusFirst: '.reevaluate-buttons .btn-meets' });
        }
    } catch (_) {
        modal.classList.add('active');
        modal.setAttribute('aria-hidden', 'false');
    }
}

function cancelReevaluation() {
    const modal = document.getElementById('reevaluateModal');
    try {
        if (window.ModalController) {
            window.ModalController.closeById('reevaluateModal');
        } else {
            if (window.A11y) try { A11y.closeDialog(modal); } catch (_) { if (typeof logError === "function") logError(_); }
            modal.classList.remove('active');
            modal.setAttribute('aria-hidden', 'true');
        }
    } catch (_) {
        if (window.A11y) try { A11y.closeDialog(modal); } catch (_) { if (typeof logError === "function") logError(_); }
        modal.classList.remove('active');
        modal.setAttribute('aria-hidden', 'true');
    }
    try {
        const bd = document.querySelector('.sa-modal-backdrop[data-modal-id="reevaluateModal"]');
        if (bd && bd.parentNode) bd.parentNode.removeChild(bd);
    } catch (_) { if (typeof logError === "function") logError(_); }
    const reviewCard = document.getElementById('reviewCard');
    if (reviewCard) { reviewCard.classList.add('active'); reviewCard.style.display = 'block'; }
}

function startReevaluation() {
    const modal = document.getElementById('reevaluateModal');
    const traitKey = modal.dataset.traitKey;
    const sectionKey = modal.dataset.sectionKey;
    const traitKeyPart = modal.dataset.traitKeyPart;
    
    // Find the trait
    const trait = allTraits.find(t => t.sectionKey === sectionKey && t.traitKey === traitKeyPart);
    
    if (!trait) {
        console.error('Trait not found for re-evaluation');
        return;
    }
    
    // Set up for re-evaluation: jump back to the trait's evaluation screen
    traitBeingReevaluated = trait;
    reevaluationReturnTo = 'review';

    // Prefer to start at the previously selected grade, fall back to 'B'
    const existing = evaluationResults[traitKey];
    currentEvaluationLevel = (existing && existing.grade) ? existing.grade : 'B';

    // Ensure we render the correct trait index
    const index = allTraits.findIndex(t => t.sectionKey === sectionKey && t.traitKey === traitKeyPart);
    if (index !== -1) currentTraitIndex = index;

    // Hide modal and review card, then show evaluation
    try { if (window.ModalController) window.ModalController.closeById('reevaluateModal'); } catch (_) { if (typeof logError === "function") logError(_); }
    if (window.A11y) try { A11y.closeDialog(modal); } catch (_) { if (typeof logError === "function") logError(_); }
    modal.classList.remove('active');
    modal.setAttribute('aria-hidden', 'true');
    try { modal.style.display = 'none'; } catch (_) { if (typeof logError === "function") logError(_); }
    try { document.querySelectorAll('.sa-modal-backdrop[data-modal-id="reevaluateModal"]').forEach(b => { if (b && b.parentNode) b.parentNode.removeChild(b); }); } catch (_) { if (typeof logError === "function") logError(_); }
    isInReviewMode = false;
    const reviewCard = document.getElementById('reviewCard');
    if (reviewCard) {
        reviewCard.classList.remove('active');
        reviewCard.style.display = 'none';
    }

    try {
        if (typeof jumpToStep === 'function' && typeof STEPS !== 'undefined') {
            jumpToStep(STEPS.evaluation);
        } else {
            const container = document.getElementById('evaluationContainer');
            if (container) { container.style.display = 'block'; container.classList.add('active'); }
            renderCurrentTrait();
        }
    } catch (_) {
        const container = document.getElementById('evaluationContainer');
        if (container) { container.style.display = 'block'; container.classList.add('active'); }
        renderCurrentTrait();
    }
}

// goBackToLastTrait()
function goBackToLastTrait() {
    if (currentTraitIndex > 0) {
        currentTraitIndex--;
        isInReviewMode = false;
        currentEvaluationLevel = 'B';
        document.getElementById('reviewCard').classList.remove('active');
        updateProgress();
        renderCurrentTrait();
    }
}

// proceedToDirectedComments()
function proceedToDirectedComments() {
    isInReviewMode = false;
    try { if (window.ModalController) window.ModalController.closeAll(); } catch (_) { if (typeof logError === "function") logError(_); }
    try {
        document.querySelectorAll('.evaluation-card, .review-card, .section-i-generation-card, .summary-card').forEach(card => {
            card.classList.remove('active');
            card.style.display = 'none';
        });
    } catch (_) { if (typeof logError === "function") logError(_); }
    const progressEl = document.getElementById('progressText');
    if (progressEl) progressEl.textContent = 'Directed Comments Selection';
    const dcCard = document.getElementById('directedCommentsCard');
    if (dcCard) { dcCard.classList.add('active'); dcCard.style.display = 'block'; }
    try {
        if (typeof showDirectedCommentsScreen === 'function') {
            showDirectedCommentsScreen();
        } else if (typeof renderDirectedCommentsGrid === 'function') {
            renderDirectedCommentsGrid();
        }
    } catch (_) { /* ignore */ }
    try { window.scrollTo({ top: 0, behavior: 'smooth' }); } catch (_) { if (typeof logError === "function") logError(_); }
}

function showSummary() {
    // Hide all other cards
    document.querySelectorAll('.evaluation-card, .directed-comments-card, .section-i-generation-card, .review-card').forEach(card => {
        card.classList.remove('active');
        card.style.display = 'none';
    });

    // PoC: profileDashboardCard, rankFilterBar, and evaluation-filters DOM
    // elements removed under Phase 1. Defensive guards retired.

    // Restore app chrome
    const header = document.querySelector('.header');
    const warning = document.getElementById('dataWarning');
    if (header) header.style.display = '';
    if (warning) warning.style.display = '';

    // Show summary card
    const summaryCard = document.getElementById('summaryCard');
    summaryCard.classList.add('active');
    summaryCard.style.display = 'block';

    const fitrepAverage = calculateFitrepAverage();
    document.getElementById('fitrepAverage').textContent = 
        `FITREP Average: ${fitrepAverage}`;

    const metaDiv = document.getElementById('evaluationMeta');
    const safeMarine = escapeHtml(evaluationMeta.marineName || '');
    const safeFrom = escapeHtml(evaluationMeta.fromDate || '');
    const safeTo = escapeHtml(evaluationMeta.toDate || '');
    const safeEvaluator = escapeHtml(evaluationMeta.evaluatorName || '');
    metaDiv.innerHTML = `
        <strong>Marine:</strong> ${safeMarine} | 
        <strong>Period:</strong> ${safeFrom} to ${safeTo} | 
        <strong>Reporting Senior:</strong> ${safeEvaluator} | 
        <strong>Completed:</strong> ${new Date().toLocaleDateString()}${evaluationMeta.sectionHApplies === false ? ' | <strong>Section H:</strong> N/O' : ''}
    `;

    // Recompute adverse designation from current state (now includes any
    // directed comments selected since the review step).
    try {
        const notice = document.getElementById('adverseNoticeSummary');
        if (notice && typeof getAdverseFindings === 'function') {
            const f = getAdverseFindings();
            notice.hidden = !f.isAdverse;
            notice.textContent = f.isAdverse ? buildAdverseNoticeText(f) : '';
        }
    } catch (_) { if (typeof logError === 'function') logError(_); }

    try {
        if (typeof renderKeyingChecklist === 'function') renderKeyingChecklist();
    } catch (_) { if (typeof logError === 'function') logError(_); }

    const summaryGrid = document.getElementById('summaryGrid');
    summaryGrid.innerHTML = '';

    // Ensure the Start Over action is visible on the summary
    try {
        const startOverBtn = document.getElementById('startOverBtn');
        if (startOverBtn) startOverBtn.style.display = '';
    } catch (_) { if (typeof logError === "function") logError(_); }
    
    // Add trait evaluations
    Object.keys(evaluationResults).forEach(key => {
        const result = evaluationResults[key];
        const item = document.createElement('div');
        item.className = 'summary-item';
        const safeSection = escapeHtml(result.section || '');
        const safeTrait = escapeHtml(result.trait || '');
        const safeGrade = escapeHtml(result.grade || '');
        const safeGradeNum = escapeHtml(String(result.gradeNumber || ''));
        const safeJust = nl2br(String(result.justification || ''));
        item.innerHTML = `
            <div class="summary-trait">${safeSection}: ${safeTrait}</div>
            <div class="summary-grade">Grade: ${safeGrade} (${safeGradeNum})</div>
            <div class="summary-justification">${safeJust}</div>
        `;
        summaryGrid.appendChild(item);
    });

    // Section I comments - tagged for print so it can be hidden from page 1
    if (evaluationMeta.sectionIComments && evaluationMeta.sectionIComments.trim()) {
        const sectionIItem = document.createElement('div');
        sectionIItem.className = 'summary-item summary-item--section-i';
        sectionIItem.dataset.printRole = 'section-i-inline';
        const safeSectionI = nl2br(evaluationMeta.sectionIComments || '');
        sectionIItem.innerHTML = `
            <div class="summary-trait">Section I - Comments</div>
            <div class="summary-justification" style="max-height: none; font-size: 13px; line-height: 1.4; white-space: pre-line;">
                ${safeSectionI}
            </div>
        `;
        summaryGrid.appendChild(sectionIItem);
    }

    // Directed comments - tagged for print so it can be hidden from page 1
    if (evaluationMeta.directedComments && evaluationMeta.directedComments.trim()) {
        const directedCommentsItem = document.createElement('div');
        directedCommentsItem.className = 'summary-item summary-item--directed';
        directedCommentsItem.dataset.printRole = 'directed-inline';
        const safeDirected = nl2br(evaluationMeta.directedComments || '');
        directedCommentsItem.innerHTML = `
            <div class="summary-trait">Section I - Directed Comments</div>
            <div class="summary-justification" style="max-height: none; font-size: 13px; line-height: 1.4; white-space: pre-line;">
                ${safeDirected}
            </div>
        `;
        summaryGrid.appendChild(directedCommentsItem);
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Explicitly expose this implementation for other modules
// Expose module API and backward-compatible shims
const EvaluationAPI = {
    startEvaluation,
    syncOccasionAvailability,
    getSectionProgress,
    getSectionInfo,
    getGradeMeaning,
    getRemainingsSections,
    updateProgress,
    renderCurrentTrait,
    renderCompletedTraitsAccordion,
    finalizeTrait,
    handleGradeAction,
    showJustificationModal,
    saveJustification,
    cancelJustification,
    cancelReevaluation,
    startReevaluation,
    editTrait,
    editJustification,
    showReevaluationModal,
    showReviewScreen,
    populateReviewScreen,
    getGradeDescription,
    goBackToLastTrait,
    proceedToDirectedComments,
    showSummary,
    /**
     * Snapshot of the closure-private navigation state, for save/resume
     * (js/persistence.js, CHARTER-AMENDMENT-002.md).
     * @returns {{currentTraitIndex: number, currentEvaluationLevel: string, isInReviewMode: boolean}}
     */
    captureNavState() {
        return {
            currentTraitIndex: currentTraitIndex,
            currentEvaluationLevel: currentEvaluationLevel,
            isInReviewMode: isInReviewMode
        };
    },
    /**
     * Rebuild the trait list and navigation state from a resumed draft.
     * evaluationMeta must already hold the resumed setup details.
     * @param {{currentTraitIndex: number, currentEvaluationLevel: string}} nav Validated navigation state.
     * @returns {number} How many traits were built.
     */
    applyNavState(nav) {
        isReportingSenior = evaluationMeta.sectionHApplies === true;
        pendingEvaluation = null;
        traitBeingReevaluated = null;
        reevaluationReturnTo = null;
        isInReviewMode = false;
        initializeTraits();
        const idx = Number(nav && nav.currentTraitIndex);
        currentTraitIndex = Number.isInteger(idx) ? Math.max(0, Math.min(idx, allTraits.length)) : 0;
        const level = nav && nav.currentEvaluationLevel;
        currentEvaluationLevel = (typeof level === 'string' && /^[A-G]$/.test(level)) ? level : 'B';
        return allTraits.length;
    },
    /**
     * Read-only view of internal state for debugging.
     */
    state: {
        get currentTraitIndex() { return currentTraitIndex; },
        get currentEvaluationLevel() { return currentEvaluationLevel; },
        get evaluationResults() { return evaluationResults; },
        get allTraits() { return allTraits; },
        get isReportingSenior() { return isReportingSenior; },
        get pendingEvaluation() { return pendingEvaluation; },
        get evaluationMeta() { return evaluationMeta; },
        get isInReviewMode() { return isInReviewMode; },
        get traitBeingReevaluated() { return traitBeingReevaluated; },
        get reevaluationReturnTo() { return reevaluationReturnTo; }
    }
};

global.Evaluation = EvaluationAPI;

// Backward-compat for inline event handlers in HTML
global.startEvaluation = EvaluationAPI.startEvaluation;
global.syncOccasionAvailability = syncOccasionAvailability;
global.goBackToLastTrait = EvaluationAPI.goBackToLastTrait;
global.proceedToDirectedComments = EvaluationAPI.proceedToDirectedComments;
global.saveJustification = EvaluationAPI.saveJustification;
global.cancelJustification = EvaluationAPI.cancelJustification;
global.cancelReevaluation = EvaluationAPI.cancelReevaluation;
global.startReevaluation = EvaluationAPI.startReevaluation;
global.editTrait = EvaluationAPI.editTrait;
global.editJustification = EvaluationAPI.editJustification;
global.handleGradeAction = EvaluationAPI.handleGradeAction;
global.evaluationShowSummary = EvaluationAPI.showSummary;
global.saveAccordionState = saveAccordionState;
// Expose mutable state objects that other modules need to read/write
// These are object references that get mutated (not reassigned), so direct export is safe
global.evaluationResults = evaluationResults;
global.evaluationMeta = evaluationMeta;
global.allTraits = allTraits;

function setupAccordionEventDelegation() {
    const hasDom = typeof document !== 'undefined' && document && typeof document.getElementById === 'function';
    if (!hasDom) return;
    const container = document.getElementById('evaluationContainer');
    if (!container || typeof container.addEventListener !== 'function') return;
    container.addEventListener('click', function(event) {
        const editBtn = event && typeof event.target !== 'undefined' && event.target ? event.target.closest && event.target.closest('.accordion-edit-btn') : null;
        if (editBtn && editBtn.dataset) {
            const traitKey = editBtn.dataset.traitKey;
            if (traitKey) {
                editTrait(traitKey);
            }
        }
    });
}
if (typeof document !== 'undefined' && document) {
    if (document.readyState === 'loading' && typeof document.addEventListener === 'function') {
        document.addEventListener('DOMContentLoaded', setupAccordionEventDelegation);
    } else {
        setupAccordionEventDelegation();
    }
}

/**
 * Whether an evaluation has started and would be lost on unload. All state is
 * in-memory with no persistence, so any recorded work — including a fully
 * drafted report — is destroyed by a refresh or navigation.
 * @returns {boolean} True once at least one trait result has been recorded.
 */
function isEvaluationInProgress() {
    return Object.keys(evaluationResults).length > 0;
}

/**
 * Whether the in-progress work is safely in the local draft
 * (CHARTER-AMENDMENT-002.md). Flushes any pending autosave first.
 * @returns {boolean} True when the draft on this device is current.
 */
function isDraftSaved() {
    try {
        return !!(global.FitrepDraft && typeof global.FitrepDraft.flush === 'function' && global.FitrepDraft.flush());
    } catch (_) { return false; }
}

// Warn before a refresh or navigation silently discards in-progress work.
if (typeof global.addEventListener === 'function') {
    global.addEventListener('beforeunload', function (event) {
        if (!isEvaluationInProgress()) return undefined;
        if (isDraftSaved()) return undefined;
        event.preventDefault();
        // Legacy browsers require returnValue to be set to trigger the prompt.
        event.returnValue = '';
        return '';
    });
}

})(typeof window !== 'undefined' ? window : globalThis);
