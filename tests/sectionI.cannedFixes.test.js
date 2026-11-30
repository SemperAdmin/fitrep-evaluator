'use strict';

// js/sectionIGenerators.js: the canned Section I writers must keep the RS's
// own words. Read on the live app 29 Nov 2026: justifications came back
// lowercased ("ssgt notional"), spliced into broken sentences ("MRO for
// Performance, SSgt Notional led ..."), repeated, tagged with grade letters,
// and mixed with pool lines stating facts the RS never gave.

const test = require('node:test');
const assert = require('node:assert');
const Gen = require('../js/sectionIGenerators.js');

const J = {
  perf: 'For Performance, SSgt Notional led a twelve Marine section through a sample field exercise and finished every assigned task on time.',
  prof: 'SSgt Notional completed the sample supply audit two weeks ahead of the deadline.',
  lead: 'SSgt Notional trained two new joins through their sample PME requirements.',
  courage: 'SSgt Notional led the sample convoy brief under pressure and corrected two safety violations.',
  judg: 'SSgt Notional managed the sample range schedule across four units without conflicts.'
};
const middle = {
  a: { section: 'Mission Accomplishment', trait: 'Performance', grade: 'D', gradeNumber: 4, justification: 'Sample data. ' + J.perf },
  b: { section: 'Mission Accomplishment', trait: 'Proficiency', grade: 'D', gradeNumber: 4, justification: J.prof },
  c: { section: 'Leadership', trait: 'Developing Subordinates', grade: 'E', gradeNumber: 5, justification: J.lead },
  d: { section: 'Individual Character', trait: 'Courage', grade: 'D', gradeNumber: 4, justification: J.courage },
  e: { section: 'Intellect and Wisdom', trait: 'Judgment', grade: 'D', gradeNumber: 4, justification: J.judg }
};
const top = {
  a: { section: 'Mission Accomplishment', trait: 'Performance', grade: 'F', gradeNumber: 6, justification: J.perf },
  b: { section: 'Mission Accomplishment', trait: 'Proficiency', grade: 'G', gradeNumber: 7, justification: J.prof },
  c: { section: 'Leadership', trait: 'Developing Subordinates', grade: 'F', gradeNumber: 6, justification: J.lead },
  d: { section: 'Individual Character', trait: 'Courage', grade: 'F', gradeNumber: 6, justification: J.courage },
  e: { section: 'Intellect and Wisdom', trait: 'Judgment', grade: 'F', gradeNumber: 6, justification: J.judg }
};
const RNGS = [() => 0, () => 0.5, () => 0.999];
const each = (fn) => [middle, top].forEach(r => Gen.STYLES.forEach(style => RNGS.forEach(random => fn(Gen.generate(style, r, [], { random }), style, r))));

test('the Marine\'s name and the RS\'s words keep their capitalization', () => {
  each((t, style) => {
    assert.ok(!/ssgt notional/.test(t), 'lowercased name: ' + style + ': ' + t);
    assert.ok(!/twelve marine section/.test(t), 'lowercased words: ' + style);
  });
});

test('no broken splices of a justification after "MRO" or "the Marine"', () => {
  each((t, style) => {
    assert.ok(!/\bMRO for\b|\bthe Marine for\b|\bMRO ssgt\b/i.test(t), style + ': ' + t);
  });
});

test('no grade letters in the prose', () => {
  each((t, style) => assert.ok(!/\([A-G]\)/.test(t), style + ': ' + t));
});

test('each justification sentence appears at most once', () => {
  each((t, style) => {
    Object.values(J).forEach(s => {
      const core = s.slice(0, 40);
      const n = t.split(core).length - 1;
      assert.ok(n <= 1, `${style}: "${core}" x${n}`);
    });
  });
});

test('the RS\'s own sentences are used, whole, in every style', () => {
  each((t, style) => {
    const hits = Object.values(J).filter(s => t.includes(s.replace(/\.$/, '')));
    assert.ok(hits.length >= 1, style + ': ' + t);
  });
});

test('no pool line states a fact the RS never gave', () => {
  const banned = [/hand selected/i, /recruiting duty/i, /commissioning program/i, /mastered section responsibilities/i,
    /rivals that of an officer/i, /above-zone/i, /administrative and training requirements/i];
  each((t, style) => banned.forEach(b => assert.ok(!b.test(t), style + ' ' + b + ': ' + t)));
});

test('a middle-tier evaluation is never called outstanding', () => {
  Gen.STYLES.forEach(style => RNGS.forEach(random => {
    const t = Gen.generate(style, middle, [], { random });
    assert.ok(!/outstanding/i.test(t), style + ': ' + t);
  }));
});

test('the promotion line is fixed per tier, not drawn at random', () => {
  const last = t => t.split(/(?<=\.)\s+/).pop();
  Gen.STYLES.forEach(style => [middle, top].forEach(r => {
    const lines = RNGS.map(random => last(Gen.generate(style, r, [], { random })));
    assert.ok(lines.every(l => l === lines[0]), style + ': ' + lines.join(' | '));
  }));
});
