/**
 * Section I generators: the original canned writers, restored as options for
 * users without a GenAI.mil key. Three styles (comprehensive, concise,
 * promotion-focused) pick openings, performance, leadership, character and
 * promotion lines from phrase pools by performance tier, add the RS's own
 * justification sentences, and pad to a word target. The phrase pools and
 * algorithms are the original ones from js/sectionI.js as of commit 1a0f6d2;
 * only the data shapes changed: they take the results map and the style as
 * arguments instead of reading the evaluationResults and
 * currentGenerationStyle globals.
 *
 * Differences from the original, on purpose:
 *  - concise does not pad (the original padded every style to 200-400 words);
 *  - the directed comments go in prescribed order around the narrative
 *    (a leading item such as Simultaneous report first, then the narrative,
 *    then the rest);
 *  - the "Build Section I" menu replaces the single Build button.
 *
 * The canned pools use superlatives that the live style check flags
 * (MCO 1610.7B ch. 4 par. 13c(2)); that is expected, the pools are unchanged,
 * and the check stays advisory. Output is plain prose, never a
 * "Section - Trait:" list.
 *
 * Load after js/headerMenus.js and js/sectionI.js.
 */
/* global module */
(function () {
  'use strict';

  const isNode = typeof module !== 'undefined' && module.exports;

  const MENU_ITEMS = [
    { style: 'scaffold', label: 'Narrative scaffold (fill in the brackets)' },
    { style: 'comprehensive', label: 'Comprehensive' },
    { style: 'concise', label: 'Concise' },
    { style: 'promotion-focused', label: 'Promotion-focused' }
  ];
  const CANNED = ['comprehensive', 'concise', 'promotion-focused'];

  // Phrase pools by performance tier (original, unchanged).
  const sectionITemplates = {
      top: {
          openings: [
              "An immensely talented and effective Marine who operates at a level beyond the grasp of peers.",
              "A highly motivated and technically proficient Marine whose performance significantly exceeds expectations.",
              "An exceptional Marine who consistently demonstrates outstanding performance across all areas of responsibility.",
              "A superior performer whose dedication to excellence and professional competence set the standard for others."
          ],
          performance: [
              "Hand selected to assume critical billets, MRO completely outperformed peers in every season.",
              "Demonstrates exceptional technical and tactical proficiency in all assigned duties.",
              "A superb technician with impressive MOS and professional skills.",
              "Consistently produces quality results while measurably improving unit performance."
          ],
          leadership: [
              "Demonstrates impeccable moral character and matchless ability among peers to lead and inspire Marines and Sailors.",
              "Provides inspirational leadership that motivates subordinates to achieve their highest potential.",
              "An absolute technical expert whose professional skill rivals that of an officer.",
              "Serves as an exemplary role model, consistently demonstrating Marine Corps values."
          ],
          character: [
              "The Corps could not find a finer ambassador for recruiting duty.",
              "Demonstrates unwavering integrity and embodies Marine Corps values in all actions.",
              "Shows exceptional courage and moral strength in challenging situations.",
              "Maintains the highest standards of personal and professional conduct."
          ],
          promotion: [
              "An absolute must for promotion.",
              "My highest recommendation for promotion.",
              "Highly recommended for any officer commissioning program.",
              "Recommended for promotion without reservation and selection for advanced training opportunities."
          ]
      },
      middle: {
          openings: [
              "A talented Marine whose performance during the period was outstanding.",
              "A mature and dedicated Marine who performs duties with professionalism and attention to detail.",
              "A conscientious Marine who demonstrates solid performance and commitment to mission accomplishment.",
              "A dependable Marine who maintains appropriate standards and contributes positively to unit effectiveness."
          ],
          performance: [
              "MRO quickly mastered section responsibilities and guided section to superior results.",
              "A superb technician with impressive MOS and professional skills, MRO directed the various administrative and training requirements of the unit with impressive precision.",
              "Maintains required standards and contributes effectively to unit mission accomplishment.",
              "Exhibits reliable performance and adaptability in various operational environments."
          ],
          leadership: [
              "A mature and dedicated leader who provides a guiding and steadying influence on Marines and Sailors.",
              "Shows sound judgment in routine situations and handles responsibilities competently.",
              "Provides adequate supervision and guidance to assigned personnel.",
              "Maintains professional demeanor and sets a positive example for junior Marines."
          ],
          character: [
              "Maintains high standards of personal conduct and demonstrates Marine Corps values.",
              "Shows good moral character and makes sound ethical decisions.",
              "Demonstrates reliability and commitment to Marine Corps standards."
          ],
          promotion: [
              "Highly recommended for promotion and billets of increased responsibility.",
              "Ready for promotion and additional responsibilities commensurate with grade.",
              "Recommend for continued professional development and promotion consideration.",
              "Suitable for promotion and assignment to positions of increased responsibility."
          ]
      },
      developing: {
          openings: [
              "An effective Marine who operates at a level expected of a Marine with rank and experience.",
              "A developing Marine who shows improvement and commitment to professional growth.",
              "A Marine who operates at the level expected for rank but has room for improvement.",
              "A Marine who demonstrates basic competency but needs additional mentoring and development."
          ],
          performance: [
              "Demonstrates the leadership and technical skills required to accomplish assigned billet responsibilities.",
              "Shows understanding of fundamental duties but needs improvement in execution.",
              "Performs routine tasks adequately but requires supervision for complex assignments.",
              "Directs the various administrative and training requirements of the unit with limited guidance."
          ],
          leadership: [
              "Demonstrates basic leadership potential but requires continued development.",
              "Shows improvement in supervisory skills but needs additional mentoring.",
              "Exhibits potential for leadership growth with proper guidance and experience.",
              "Requires continued development in decision-making and problem-solving abilities."
          ],
          character: [
              "Shows commitment to Marine Corps values and personal development.",
              "Demonstrates basic understanding of professional standards.",
              "Shows potential for growth in personal and professional conduct."
          ],
          promotion: [
              "Promote.",
              "Suitable for promotion with additional training and mentoring.",
              "Recommend for professional development programs and promotion when due.",
              "Requires continued growth but shows potential for future advancement."
          ]
      }
  };

  // ---- analysis (original algorithms; the results map is passed in) ----

  function analyzeTraitEvaluations(evaluationResults) {
      const grades = Object.values(evaluationResults || {}).map(r => r.gradeNumber);
      const total = grades.length;
      const average = total ? grades.reduce((sum, grade) => sum + grade, 0) / total : 0;
      const highGrades = grades.filter(g => g >= 6).length; // F and G grades
      const midGrades = grades.filter(g => g >= 4 && g <= 5).length; // D and E grades
      const lowGrades = grades.filter(g => g <= 3).length; // A, B, C grades
      const aGrades = grades.filter(g => g === 1).length; // A grades only
      const bcGrades = grades.filter(g => g >= 2 && g <= 3).length; // B and C grades
    
      // Determine performance tier
      let tier = 'middle';
      if (total === 0) {
          tier = 'middle';
      } else if (average >= 5.5 && highGrades >= total * 0.4) {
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
          percentageHigh: (total ? (highGrades / total) * 100 : 0).toFixed(1),
          percentageMid: (total ? (midGrades / total) * 100 : 0).toFixed(1),
          percentageLow: (total ? (lowGrades / total) * 100 : 0).toFixed(1)
      };
  }

  function extractKeyAccomplishments(evaluationResults) {
      const accomplishments = [];
    
      Object.values(evaluationResults || {}).forEach(result => {
          if (result.gradeNumber >= 4) { // D grade or higher
              const justification = String(result.justification || '');
              // Extract meaningful sentences with better patterns
              const sentences = justification.split(/[.!?]+/);
              const meaningful = sentences.find(s => 
                  s.trim().length > 20 && 
                  (s.toLowerCase().includes('led') || 
                   s.toLowerCase().includes('achieved') ||
                   s.toLowerCase().includes('improved') ||
                   s.toLowerCase().includes('exceeded') ||
                   s.toLowerCase().includes('completed') ||
                   s.toLowerCase().includes('managed') ||
                   s.toLowerCase().includes('developed') ||
                   s.toLowerCase().includes('implemented') ||
                   s.toLowerCase().includes('organized') ||
                   s.toLowerCase().includes('trained') ||
                   s.toLowerCase().includes('supervised') ||
                   s.toLowerCase().includes('coordinated'))
              );
            
              if (meaningful) {
                  accomplishments.push({
                      section: result.section,
                      trait: result.trait,
                      grade: result.grade,
                      gradeNumber: result.gradeNumber,
                      accomplishment: meaningful.trim(),
                      sectionKey: getTraitSectionKey(result.section)
                  });
              }
          }
      });
    
      // Sort by grade (highest first) and return top accomplishments
      return accomplishments.sort((a, b) => b.gradeNumber - a.gradeNumber);
  }

  function getTraitSectionKey(sectionTitle) {
      const sectionMap = {
          'Mission Accomplishment': 'mission',
          'Individual Character': 'character',
          'Leadership': 'leadership',
          'Intellect and Wisdom': 'intellect',
          'Fulfillment of Evaluation Responsibilities': 'evaluation'
      };
      return sectionMap[sectionTitle] || 'general';
  }

  function analyzePerformancePatterns(evaluationResults) {
      const results = Object.values(evaluationResults || {});
      const patterns = {
          strongestAreas: [],
          developmentAreas: [],
          consistentPerformer: false,
          standoutTraits: [],
          leadershipFocus: false,
          technicalExcellence: false
      };
    
      // Identify strongest performing areas
      const sectionAverages = {};
      const sectionCounts = {};
    
      results.forEach(result => {
          const section = getTraitSectionKey(result.section);
          if (!sectionAverages[section]) {
              sectionAverages[section] = 0;
              sectionCounts[section] = 0;
          }
          sectionAverages[section] += result.gradeNumber;
          sectionCounts[section]++;
      });
    
      // Calculate section averages
      Object.keys(sectionAverages).forEach(section => {
          sectionAverages[section] = sectionAverages[section] / sectionCounts[section];
      });
    
      // Find strongest areas (above 4.5 average)
      patterns.strongestAreas = Object.keys(sectionAverages)
          .filter(section => sectionAverages[section] >= 4.5)
          .sort((a, b) => sectionAverages[b] - sectionAverages[a]);
    
      // Find development areas (below 3.5 average)
      patterns.developmentAreas = Object.keys(sectionAverages)
          .filter(section => sectionAverages[section] <= 3.5);
    
      // Check for consistency (standard deviation < 1.0)
      const allGrades = results.map(r => r.gradeNumber);
      const avg = allGrades.length ? allGrades.reduce((sum, grade) => sum + grade, 0) / allGrades.length : 0;
      const variance = allGrades.length ? allGrades.reduce((sum, grade) => sum + Math.pow(grade - avg, 2), 0) / allGrades.length : 0;
      patterns.consistentPerformer = allGrades.length > 0 && Math.sqrt(variance) < 1.0;
    
      // Identify standout traits (grade 6+)
      patterns.standoutTraits = results
          .filter(r => r.gradeNumber >= 6)
          .map(r => ({ trait: r.trait, grade: r.grade }));
    
      // Check for leadership focus
      patterns.leadershipFocus = sectionAverages.leadership >= 4.5;
    
      // Check for technical excellence
      patterns.technicalExcellence = sectionAverages.mission >= 5.0;
    
      return patterns;
  }

  /**
   * Expand a generated Section I comment to fall within a target word range.
   * Uses the analysis, patterns, and accomplishments arrays to pad with
   * relevant performance content drawn from the user's own justifications.
   */
  function expandCommentToTarget(comment, analysis, patterns, accomplishments, minWords, maxWords) {
      const wordCount = (text) => text.trim().split(/\s+/).filter(Boolean).length;

      const sectionLabel = {
          mission: 'mission accomplishment',
          leadership: 'leadership',
          character: 'individual character',
          intellect: 'intellect and wisdom',
          evaluation: 'evaluation responsibilities',
          general: 'overall performance'
      };

      const addedSentences = new Set();
      let workingComment = comment;

      // Build a pool of expansion sentences sourced from the user's data.
      const pool = [];

      // 1) Strongest-area synthesis sentences
      if (patterns.strongestAreas && patterns.strongestAreas.length > 0) {
          const labels = patterns.strongestAreas.map(s => sectionLabel[s] || s);
          if (labels.length === 1) {
              pool.push(`Demonstrates particular strength in ${labels[0]}, consistently delivering results that reinforce unit readiness and operational effectiveness.`);
          } else if (labels.length >= 2) {
              pool.push(`Demonstrates broad capability across ${labels.slice(0, -1).join(', ')} and ${labels[labels.length - 1]}, with sustained performance that reinforces unit readiness and mission accomplishment.`);
          }
      }

      // 2) Standout-trait sentences with grades
      if (patterns.standoutTraits && patterns.standoutTraits.length > 0) {
          const top = patterns.standoutTraits.slice(0, 3);
          const traitList = top.map(t => `${t.trait.toLowerCase()} (${t.grade})`);
          if (traitList.length === 1) {
              pool.push(`Exceptional performance in ${traitList[0]} sets a clear example for peers and contemporaries.`);
          } else if (traitList.length === 2) {
              pool.push(`Notable performance in ${traitList[0]} and ${traitList[1]} establishes a benchmark for peers and contemporaries.`);
          } else {
              pool.push(`Notable performance in ${traitList[0]}, ${traitList[1]}, and ${traitList[2]} establishes a benchmark for peers and contemporaries.`);
          }
      }

      // 3) Accomplishment-driven detail sentences
      if (accomplishments && accomplishments.length > 0) {
          accomplishments.slice(0, 4).forEach((acc, idx) => {
              const text = String(acc.accomplishment || '').trim();
              if (text.length === 0) return;
              const phrase = text.charAt(0).toLowerCase() + text.slice(1);
              const cleaned = phrase.replace(/[.!?]+$/, '');
              if (idx === 0) {
                  pool.push(`In ${acc.section.toLowerCase()}, MRO ${cleaned}.`);
              } else if (idx === 1) {
                  pool.push(`Within ${acc.section.toLowerCase()}, the Marine ${cleaned}.`);
              } else {
                  pool.push(`Additional contribution in ${acc.section.toLowerCase()} where the Marine ${cleaned}.`);
              }
          });
      }

      // 4) Tier-based synthesis sentences
      if (analysis.tier === 'top') {
          pool.push(`Performance reflects an exceptional grasp of duties and an above-zone level of professional maturity.`);
          pool.push(`Operates with minimal supervision and consistently produces results that exceed billet requirements.`);
          pool.push(`Carries the bearing and judgment of a senior Marine and serves as a force multiplier within the command.`);
      } else if (analysis.tier === 'middle') {
          pool.push(`Performance reflects a strong understanding of duties and steady professional growth across the reporting period.`);
          pool.push(`Operates with limited supervision and delivers consistent results aligned with billet requirements.`);
          pool.push(`Models the standards of bearing, initiative, and accountability expected of contemporaries.`);
      } else {
          pool.push(`Performance reflects developing capability with measurable improvement across the reporting period.`);
          pool.push(`Responds well to mentorship and shows commitment to mastering billet requirements.`);
          pool.push(`Demonstrates the foundational discipline and bearing required for continued service and growth.`);
      }

      // 5) Development-area sentence (factual, not negative-toned)
      if (patterns.developmentAreas && patterns.developmentAreas.length > 0) {
          const dev = patterns.developmentAreas.map(s => sectionLabel[s] || s).join(' and ');
          pool.push(`Continued development in ${dev} will further strengthen the Marine's contribution to the command.`);
      }

      // 6) Closing context sentence
      pool.push(`Sustained performance over the reporting period supports the assessment recorded above and the recommendation that follows.`);

      // Append pool sentences until we hit the minimum word count.
      let i = 0;
      while (wordCount(workingComment) < minWords && i < pool.length) {
          const sentence = pool[i];
          if (!addedSentences.has(sentence)) {
              // Insert before the final promotion statement so the recommendation
              // remains the closer. Promotion statement is the last sentence.
              const lastDot = workingComment.lastIndexOf('. ');
              if (lastDot > 0 && lastDot < workingComment.length - 2) {
                  const head = workingComment.slice(0, lastDot + 1);
                  const tail = workingComment.slice(lastDot + 1).trim();
                  workingComment = `${head} ${sentence} ${tail}`.replace(/\s+/g, ' ').trim();
              } else {
                  workingComment = `${workingComment} ${sentence}`.replace(/\s+/g, ' ').trim();
              }
              addedSentences.add(sentence);
          }
          i++;
      }

      // Trim to max if we overshot.
      if (wordCount(workingComment) > maxWords) {
          const sentences = workingComment.split(/(?<=[.!?])\s+/);
          let trimmed = '';
          for (const s of sentences) {
              const next = trimmed ? `${trimmed} ${s}` : s;
              if (wordCount(next) > maxWords) break;
              trimmed = next;
          }
          workingComment = trimmed || workingComment;
      }

      return workingComment;
  }

  // Random pick. generate() swaps in a caller-supplied source for tests.
  let rng = Math.random;

  function generateEnhancedPromotionEndorsement(performanceTier, patterns) {
      let promotionStatement = '';
    
      // Generate promotion recommendation based on performance tier and patterns
      if (performanceTier === 'top') {
          if (patterns.technicalExcellence && patterns.leadershipFocus) {
              promotionStatement = "An absolute must for promotion.";
          } else if (patterns.standoutTraits.length >= 3) {
              promotionStatement = "My highest recommendation for promotion.";
          } else {
              const topStatements = [
                  "Highly recommended for promotion.",
                  "Promote at first opportunity.",
                  "An absolute must for promotion."
              ];
              promotionStatement = getRandomFromArray(topStatements);
          }
        
          // Add additional endorsements for exceptional performers
          if (patterns.consistentPerformer && patterns.strongestAreas.length >= 3) {
              promotionStatement += " Highly recommended for any officer commissioning program.";
          }
        
      } else if (performanceTier === 'middle') {
          if (patterns.strongestAreas.length >= 2) {
              const middleStatements = [
                  "Highly recommended for promotion and billets of increased responsibility.",
                  "Strongly recommended for promotion."
              ];
              promotionStatement = getRandomFromArray(middleStatements);
          } else {
              const standardStatements = [
                  "Highly recommended for promotion.",
                  "Promote at first opportunity."
              ];
              promotionStatement = getRandomFromArray(standardStatements);
          }
        
      } else if (performanceTier === 'developing') {
          if (patterns.developmentAreas.length > 2) {
              promotionStatement = "Promote.";
          } else {
              const developingStatements = [
                  "Recommended for promotion.",
                  "Promote with peers.",
                  "Promote."
              ];
              promotionStatement = getRandomFromArray(developingStatements);
          }
      }
    
      return promotionStatement;
  }

  function getRandomFromArray(array) {
      return array[Math.floor(rng() * array.length)];
  }

  function getRandomTemplate(templates) {
      return templates[Math.floor(rng() * templates.length)];
  }

  /**
   * The canned narrative paragraph for one style (the original
   * generateSectionIComment body, with the results and style passed in).
   * @param {string} style comprehensive, concise or promotion-focused.
   * @param {Object} results evaluationResults-shaped map.
   * @returns {string} One paragraph of plain prose.
   */
  function buildNarrative(style, results) {
    const analysis = analyzeTraitEvaluations(results);
    const accomplishments = extractKeyAccomplishments(results);
    const patterns = analyzePerformancePatterns(results);
    const templates = sectionITemplates[analysis.tier];

    let comment = '';

    // Opening statement - enhanced based on patterns
    let opening = getRandomTemplate(templates.openings);
    if (patterns.consistentPerformer && analysis.tier === 'top') {
        opening = "An immensely talented and effective Marine who operates at a level beyond the grasp of peers.";
    } else if (patterns.technicalExcellence) {
        opening = "A highly motivated and technically proficient Marine whose performance significantly exceeds expectations.";
    }
    comment += opening + ' ';

    // Performance section with specific accomplishments
    if (patterns.strongestAreas.includes('mission') && accomplishments.length > 0) {
        const missionAccomplishments = accomplishments.filter(a => a.sectionKey === 'mission');
        if (missionAccomplishments.length > 0) {
            comment += `MRO ${missionAccomplishments[0].accomplishment.toLowerCase()}. `;
        } else {
            comment += getRandomTemplate(templates.performance) + ' ';
        }
    } else {
        comment += getRandomTemplate(templates.performance) + ' ';
    }

    // Leadership section - enhanced based on leadership performance
    if (patterns.leadershipFocus || style === 'comprehensive' || analysis.tier === 'top') {
        const leadershipAccomplishments = accomplishments.filter(a => a.sectionKey === 'leadership');
        if (leadershipAccomplishments.length > 0 && style !== 'concise') {
            comment += `${leadershipAccomplishments[0].accomplishment}. `;
        } else {
            comment += getRandomTemplate(templates.leadership) + ' ';
        }
    }

    // Character section - adapt based on character grades
    if (patterns.strongestAreas.includes('character')) {
        comment += "Demonstrates impeccable moral character and matchless ability among peers to lead and inspire Marines and Sailors. ";
    } else {
        comment += getRandomTemplate(templates.character) + ' ';
    }

    // Add specific standout traits for comprehensive style
    if (style === 'comprehensive' && patterns.standoutTraits.length > 0) {
        const traitText = patterns.standoutTraits.map(t => `${t.trait.toLowerCase()} (${t.grade})`).slice(0, 2).join(' and ');
        comment += `Particularly noteworthy performance in ${traitText}. `;
    }

    // Add multiple accomplishments for comprehensive comments
    if (style === 'comprehensive' && accomplishments.length > 1) {
        const topAccomplishments = accomplishments.slice(0, 3);
        const achievementTexts = topAccomplishments.map(a => a.accomplishment.toLowerCase());

        if (achievementTexts.length === 2) {
            comment += `Key accomplishments include: ${achievementTexts[0]} and ${achievementTexts[1]}. `;
        } else if (achievementTexts.length >= 3) {
            comment += `Key accomplishments include: ${achievementTexts[0]}, ${achievementTexts[1]}, and ${achievementTexts[2]}. `;
        }
    }

    // Generate promotion recommendation with enhanced logic
    comment += generateEnhancedPromotionEndorsement(analysis.tier, patterns);

    // Clean up the comment
    comment = comment.replace(/\s+/g, ' ').trim();

    // The original padded every style to 200-400 words. Concise stays concise.
    const minWords = style === 'concise' ? 0 : 200;
    return expandCommentToTarget(comment, analysis, patterns, accomplishments, minWords, 400);
  }

  /**
   * Put the narrative among the directed comments in prescribed order: a
   * leading item (Simultaneous report, DC-occasion reason) first, then the
   * narrative, then the other directed comments, one per line.
   * @param {string} narrative The narrative paragraph.
   * @param {Array<string|{text: string, leading: boolean}>|string} directed
   *   The directed comments already in Section I order (the shape of
   *   getOrderedDirectedComments()), or one string of blank-line separated text.
   * @returns {string} The Section I text.
   */
  function compose(narrative, directed) {
    let list = [];
    if (Array.isArray(directed)) list = directed;
    else if (typeof directed === 'string' && directed.trim()) list = directed.split(/\n\s*\n/);
    const items = list.map(d => (d && typeof d === 'object')
      ? { text: String(d.text || '').trim(), leading: Boolean(d.leading) }
      : { text: String(d).trim(), leading: false }).filter(d => d.text);
    const lines = [];
    items.filter(d => d.leading).forEach(d => lines.push(d.text));
    lines.push(narrative);
    items.filter(d => !d.leading).forEach(d => lines.push(d.text));
    return lines.join('\n');
  }

  /**
   * Generate Section I text in one of the canned styles.
   * @param {string} style comprehensive, concise or promotion-focused.
   * @param {Object} results evaluationResults-shaped map.
   * @param {Array|string} directed Ordered directed comments (see compose).
   * @param {{random?: function(): number}} [opts] A random source, for tests.
   * @returns {string} Narrative, then directed comments in prescribed order.
   */
  function generate(style, results, directed, opts) {
    if (CANNED.indexOf(style) === -1) throw new Error('Unknown Section I style: ' + style);
    const previous = rng;
    rng = (opts && typeof opts.random === 'function') ? opts.random : Math.random;
    try {
      return compose(buildNarrative(style, results), directed);
    } finally {
      rng = previous;
    }
  }

  /**
   * Mount the "Build Section I" menu at each [data-section-i-menu] element.
   * Each item runs generateSectionIComment(style) from js/sectionI.js.
   * @returns {void}
   */
  function mountMenu() {
    const M = typeof window !== 'undefined' ? window.FitrepMenus : null;
    if (!M || typeof M.createMenu !== 'function') return;
    document.querySelectorAll('[data-section-i-menu]').forEach(function (host) {
      if (host.childElementCount > 0) return;
      const menu = M.createMenu({
        id: 'section-i-build',
        label: 'Build Section I',
        icon: 'pen',
        className: 'hm--field',
        ariaLabel: 'Build Section I, choose a style',
        getItems: function () {
          return MENU_ITEMS.map(function (it) {
            return {
              id: it.style,
              label: it.label,
              run: function () {
                if (typeof window.generateSectionIComment === 'function') window.generateSectionIComment(it.style);
              }
            };
          });
        }
      });
      host.appendChild(menu.root);
    });
  }

  const api = {
    generate: generate,
    buildNarrative: buildNarrative,
    compose: compose,
    analyzeTraitEvaluations: analyzeTraitEvaluations,
    extractKeyAccomplishments: extractKeyAccomplishments,
    analyzePerformancePatterns: analyzePerformancePatterns,
    expandCommentToTarget: expandCommentToTarget,
    sectionITemplates: sectionITemplates,
    STYLES: CANNED,
    MENU_ITEMS: MENU_ITEMS,
    mountMenu: mountMenu
  };

  if (typeof window !== 'undefined') {
    window.FitrepSectionIGenerators = api;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountMenu);
    else mountMenu();
  }
  if (isNode) module.exports = api;
})();
