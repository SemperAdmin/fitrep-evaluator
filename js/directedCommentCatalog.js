// Directed comment catalog, generated from the validated rules spec (MCO 1610.7B
// as amended by MARADMINs 308/23, 634/23, 575/24, 595/24, 209/26, 066/26).
// Wording is verbatim from the order. Each entry carries its source cite.
// "order" is Section I placement (Simultaneous report first; accelerated last).
// author RO / selectable:false entries are made by the RO or are notes, so the
// RS tool lists them but never writes them into Section I.
const DIRECTED_COMMENT_CATALOG = [
  {
    "id": "simultaneous-report",
    "title": "Simultaneous report",
    "reference": "Item 4",
    "template": "Simultaneous report",
    "fields": [],
    "adverse": false,
    "order": 1,
    "requiredWording": "Simultaneous report",
    "source": "MCO 1610.7B ch.4 para 18b(2), md:4918-4920",
    "trigger": "MRO holds multiple regular duty assignments (Item 4).",
    "note": "Section I comments must BEGIN with these words (no \"Directed Comment\" prefix prescribed). Mandatory (word picture) comments are listed first per ch.4 13c(1)(a), but 18b(2) says section I must begin with \"Simultaneous report\" - it goes first. The DC occasion reason comes next (ch.3 para 3b(4)).",
    "author": "RS",
    "selectable": true,
    "prefixExempt": true,
    "leading": true
  },
  {
    "id": "occasion-dc-reason",
    "title": "Occasion DC: reason for submission",
    "reference": "Item 3a",
    "template": "Directed Comment. Sect A, Item 3a: {reason}",
    "fields": [
      {
        "key": "reason",
        "label": "Reason for DC submission"
      }
    ],
    "adverse": false,
    "order": 10,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(1)(a)1 md:4883; ch.3 para 3b(4) md:1285-1286 (\"Begin section I of all DC reports by stating the reason for submission\")",
    "trigger": "Occasion = DC.",
    "author": "RS",
    "selectable": true,
    "leading": true
  },
  {
    "id": "occasion-fd-no",
    "title": "Occasion FD: report is N/O",
    "reference": "Item 3a",
    "template": "Directed Comment. Sect A, Item 3a: {justification}",
    "fields": [
      {
        "key": "justification",
        "label": "Reason the FD report is N/O"
      }
    ],
    "adverse": false,
    "order": 11,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(1)(a)2a md:4887; ch.3 para 4g(2) md:1407-1410",
    "trigger": "Occasion = FD and the report is N/O.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "occasion-fd-early-termination",
    "title": "Occasion FD: temporary duty terminated early",
    "reference": "Item 3a",
    "template": "Directed Comment. Sect A, Item 3a: Temporary duty terminated early. {reason}",
    "fields": [
      {
        "key": "reason",
        "label": "Reason for early termination"
      }
    ],
    "adverse": false,
    "order": 12,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(1)(a)2b md:4889-4890; ch.3 para 4g(3) md:1412-1414",
    "trigger": "Occasion = FD and temporary duty was terminated early (projected 31 days or longer).",
    "note": "Termination for cause requires ch.5 processing.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "occasion-rt-no",
    "title": "Occasion RT: report is N/O",
    "reference": "Item 3a",
    "template": "Directed Comment. Sect A, Item 3a: {justification}",
    "fields": [
      {
        "key": "justification",
        "label": "Reason the RT report is N/O"
      }
    ],
    "adverse": false,
    "order": 13,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(1)(a)3 md:4891-4892; ch.3 para 4m(1) md:1535-1542",
    "trigger": "Occasion = RT and the report is N/O.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "period-short-observed-exception",
    "title": "Observed report of 89 days or less (exception to policy)",
    "reference": "Item 3b",
    "template": "Directed Comment. Sect A, Item 3b: Exception to policy requested for an observed report of {days} days. {events} {extent}",
    "fields": [
      {
        "key": "days",
        "label": "Days in period"
      },
      {
        "key": "events",
        "label": "Significant events that increased quantity/quality of observation"
      },
      {
        "key": "extent",
        "label": "How/extent of observation (hours/day, days/week)"
      }
    ],
    "adverse": false,
    "order": 14,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(1)(b)1 md:4894-4898; ch.3 para 5c md:1598-1633",
    "trigger": "Observed report covering a reporting period of 89 days or less (exception to policy).",
    "note": "Three things must be clear: (a) RS requests an exception to policy; (b) what events increased observation; (c) how and extent of observation.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "period-non-availability",
    "title": "Period of 30 or more days of non-availability",
    "reference": "Item 3b",
    "template": "Directed Comment. Sect A, Item 3b: Period of non-availability {from} to {to}. {reason}",
    "fields": [
      {
        "key": "from",
        "label": "From (YYYYMMDD)"
      },
      {
        "key": "to",
        "label": "To (YYYYMMDD)"
      },
      {
        "key": "reason",
        "label": "Reason (e.g. terminal leave)"
      }
    ],
    "adverse": false,
    "order": 15,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(1)(b)2 md:4899; ch.3 para 5b md:1590-1596, 4h(2) md:1441-1445, 7e md:1721-1729",
    "trigger": "Any period of 30 or more consecutive days when the MRO or RS was not available (incl. PTAD / terminal leave on EN, terminal leave on extended EN).",
    "note": "Do not state medical reasons that do not affect performance (ch.4 para 13d(10)).",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "type-combat",
    "title": "Type duty C or B: combat",
    "reference": "Item 3c",
    "template": "Directed Comment. Sect A, Item 3c: {operation}. {actions}",
    "fields": [
      {
        "key": "operation",
        "label": "Nature of the combat operation"
      },
      {
        "key": "actions",
        "label": "MRO actions related to the operation"
      }
    ],
    "adverse": false,
    "order": 16,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(1)(c)1 md:4903-4907; ch.6 para 3e md:6794-6844",
    "trigger": "Type duty C (combat) or B (both combat and joint).",
    "note": "Must meet combat criteria (project/crisis code area; hostile fire/direct support).",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "type-joint",
    "title": "Type duty J or B: joint",
    "reference": "Item 3c",
    "template": "Directed Comment. Sect A, Item 3c: {joint_efforts}",
    "fields": [
      {
        "key": "joint_efforts",
        "label": "Extent of efforts/accomplishments on joint matters, training planned/executed, exercise participation"
      }
    ],
    "adverse": false,
    "order": 17,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(1)(c)2 md:4909-4916",
    "trigger": "Type duty J (joint) or B.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "special-case-adverse",
    "title": "Special case 5a: adverse report",
    "reference": "Item 5a",
    "template": "Directed Comment. Sect A, Item 5a: {adverse_actions}",
    "fields": [
      {
        "key": "adverse_actions",
        "label": "The adverse actions themselves (what the MRO did/failed to do), not the result"
      }
    ],
    "adverse": true,
    "order": 20,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(3)(a) md:4923-4924; ch.5 para 10c(3)(a) md:6574-6581; para 10b combine like items md:6551-6561",
    "trigger": "Item 5a Adverse marked.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "special-case-not-observed",
    "title": "Special case 5b: not observed (N/O)",
    "reference": "Item 5b",
    "template": "Directed Comment. Sect A, Item 5b: {reason}",
    "fields": [
      {
        "key": "reason",
        "label": "Reason the report is N/O / periods of non-availability"
      }
    ],
    "adverse": false,
    "order": 21,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(3)(b) md:4926-4928",
    "trigger": "Item 5b N/O marked and the reporting period exceeds 90 days; also periods of non-availability including terminal leave.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "special-case-chain-modified-no",
    "title": "Special case 5b: N/O after reporting chain modification",
    "reference": "Item 5b",
    "template": "Directed Comment. Sect A, Item 5b: This report is N/O due to insufficient observation following modification of the reporting chain.",
    "fields": [],
    "adverse": false,
    "order": 22,
    "requiredWording": "This report is N/O due to insufficient observation following modification of the reporting chain.",
    "source": "MCO 1610.7B ch.5 (3OS process) md:6440-6444",
    "trigger": "N/O report because the new RS lacks observation after a 3OS-directed reporting chain modification.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "commendatory-material",
    "title": "Commendatory material",
    "reference": "Item 6a",
    "template": "Directed Comment. Sect A, Item 6a: {description}",
    "fields": [
      {
        "key": "description",
        "label": "Nature of the commendatory material"
      }
    ],
    "adverse": false,
    "order": 30,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 4f(1)(c) md:2289-2290; para 18b(4)(a) md:4932-4934",
    "trigger": "Item 6a marked.",
    "note": "Do not discuss pending award recommendations; do not attach citations.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "derogatory-material",
    "title": "Derogatory material",
    "reference": "Item 6b",
    "template": "Directed Comment. Sect A, Item 6b: {type} - {adverse_actions}",
    "fields": [
      {
        "key": "type",
        "label": "Type of derogatory material (6105, page 11, 3005, etc.)"
      },
      {
        "key": "adverse_actions",
        "label": "What the MRO did/failed to do"
      }
    ],
    "adverse": true,
    "order": 31,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(4)(b) md:4935-4937; ch.5 para 10c(4)(a) md:6585-6592; ch.5 md:5351-5353",
    "trigger": "Item 6b marked (renders adverse).",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "disciplinary-action",
    "title": "Disciplinary action",
    "reference": "Item 6c",
    "template": "Directed Comment. Sect A, Item 6c: {type} - {adverse_actions}",
    "fields": [
      {
        "key": "type",
        "label": "Type of disciplinary action (NJP, court-martial, civilian conviction)"
      },
      {
        "key": "adverse_actions",
        "label": "What the MRO did/failed to do (e.g. violated Article 92 in that ...)"
      }
    ],
    "adverse": true,
    "order": 32,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(4)(b); ch.5 para 10c(4)(a), 10b(1) example md:6554-6557, 5904-5909",
    "trigger": "Item 6c marked (renders adverse); occasion is GC or DC.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "promotion-not-recommended-contemporaries",
    "title": "Not recommended for promotion with contemporaries",
    "reference": "Item 7b",
    "template": "Directed Comment. Sect A, Item 7b: I recommend that the MRO not be considered for promotion with contemporaries.",
    "fields": [],
    "adverse": true,
    "order": 40,
    "requiredWording": "I recommend that the MRO not be considered for promotion with contemporaries.",
    "source": "MCO 1610.7B ch.4 para 18b(5)(a) md:4945-4950; ch.5 para 10c(5)(a) md:6600-6607",
    "trigger": "Item 7b (No) marked; choose one of two statements.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "promotion-not-recommended-any-time",
    "title": "Not recommended for promotion at any time",
    "reference": "Item 7b",
    "template": "Directed Comment. Sect A, Item 7b: I recommend that the MRO not be considered for promotion at any time.",
    "fields": [],
    "adverse": true,
    "order": 40,
    "requiredWording": "I recommend that the MRO not be considered for promotion at any time.",
    "source": "MCO 1610.7B ch.4 para 18b(5)(a) md:4948-4951; ch.5 para 10c(5)(a)",
    "trigger": "Item 7b (No) marked; choose one of two statements.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "qual-u-x",
    "title": "Weapons qualification code U or X",
    "reference": "Item 8a",
    "template": "Directed Comment. Sect A, Item 8a: {explanation}",
    "fields": [
      {
        "key": "explanation",
        "label": "Whether the MRO was or was not complicit/negligent or failed due diligence, with supporting facts"
      }
    ],
    "adverse": false,
    "order": 50,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 4h(1)(g) md:2443-2447; para 18b(6)(a) md:4961-4965; ch.5 para 10c(6)(a) md:6611-6619",
    "trigger": "Item 8a rifle or pistol code U or X.",
    "note": "Becomes adverse (5a) if RS finds negligence/lack of effort.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "pft-cft-single-event-fail",
    "title": "PFT/CFT failed a single event",
    "reference": "Item 8b / 8c",
    "template": "Directed Comment. Sect A, Item {item}: The MRO failed the {event} event of the {test}.",
    "fields": [
      {
        "key": "item",
        "label": "8b or 8c",
        "options": [
          "8b",
          "8c"
        ]
      },
      {
        "key": "test",
        "label": "PFT or CFT",
        "options": [
          "PFT",
          "CFT"
        ]
      },
      {
        "key": "event",
        "label": "Event failed"
      }
    ],
    "adverse": true,
    "order": 51,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 4h(2)(b) md:2477-2482, 4h(3)(b) md:2551-2556; para 18b(6)(b) md:4969-4971; ch.5 para 10c(6)(b) md:6623-6625",
    "trigger": "PFT or CFT code F with a passing overall score but failed minimum on a single event (also whenever F).",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "pft-cft-c150-remedial",
    "title": "PFT/CFT failed, then passed (C150)",
    "reference": "Item 8b / 8c",
    "template": "Directed Comment. Sect A, Item {item}: The MRO failed a {test} during the reporting period. Remedial score by event: {scores}.",
    "fields": [
      {
        "key": "item",
        "label": "8b or 8c",
        "options": [
          "8b",
          "8c"
        ]
      },
      {
        "key": "test",
        "label": "PFT or CFT",
        "options": [
          "PFT",
          "CFT"
        ]
      },
      {
        "key": "scores",
        "label": "Remediated score by event"
      }
    ],
    "adverse": true,
    "order": 52,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 4h(2)(c) md:2484-2488, 4h(3)(c) md:2558-2562; para 18b(6)(b) md:4973-4975",
    "trigger": "Item 8b/8c shows C150 (failed, then passed, in period).",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "pft-cft-rdnt",
    "title": "PFT/CFT required, did not take (RDNT)",
    "reference": "Item 8b / 8c",
    "template": "Directed Comment. Sect A, Item {item}: {explanation}",
    "fields": [
      {
        "key": "item",
        "label": "8b or 8c",
        "options": [
          "8b",
          "8c"
        ]
      },
      {
        "key": "explanation",
        "label": "Facts showing why the MRO did not take the test (scheduled events, notice, no valid excuse)"
      }
    ],
    "adverse": true,
    "order": 53,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 4h(2)(d) md:2490-2495; para 18b(6)(b) md:4977-4979; ch.5 para 10c(6)(b) md:6630-6637",
    "trigger": "Code RDNT and RS deems MRO complicit/negligent (amplifying comment required whenever RDNT is used per 4h(2)(d) note).",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "pft-cft-part",
    "title": "PFT/CFT partial (PART)",
    "reference": "Item 8b / 8c",
    "template": "Directed Comment. Sect A, Item {item}: The MRO completed {events} with a score of {scores}.",
    "fields": [
      {
        "key": "item",
        "label": "8b or 8c",
        "options": [
          "8b",
          "8c"
        ]
      },
      {
        "key": "events",
        "label": "Event(s) completed"
      },
      {
        "key": "scores",
        "label": "Score(s) for events completed"
      }
    ],
    "adverse": false,
    "order": 54,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 4h(2)(f) md:2500-2506, 4h(3)(f) md:2578-2584; para 18b(6)(b) md:4981-4985",
    "trigger": "Code PART.",
    "note": "Do NOT state why a partial was done. May say light/limited duty but not the medical reason.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "pft-cft-nreq-waiver",
    "title": "PFT/CFT not required: combat-zone waiver",
    "reference": "Item 8b / 8c",
    "template": "Directed Comment. Sect A, Item {item}: The {test} requirement was waived under {authority}.",
    "fields": [
      {
        "key": "item",
        "label": "8b or 8c",
        "options": [
          "8b",
          "8c"
        ]
      },
      {
        "key": "test",
        "label": "PFT or CFT",
        "options": [
          "PFT",
          "CFT"
        ]
      },
      {
        "key": "authority",
        "label": "Waiver authority"
      }
    ],
    "adverse": false,
    "order": 55,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 4h(2)(g) md:2514-2520, 4h(3)(g) md:2586-2592",
    "trigger": "Code NREQ because the requirement was waived for units deployed to a combat zone.",
    "note": "Listed in 4h but not in the 18b list - still required by 4h.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "body-comp-within-standards",
    "title": "Body composition: within WHtR standard",
    "reference": "Item 8e",
    "template": "Directed Comment. Sect A, Item 8e: The MRO's current body composition evaluation is within standards.",
    "fields": [],
    "adverse": false,
    "order": 60,
    "requiredWording": "The MRO's current body composition evaluation is within standards.",
    "source": "MARADMIN 066/26 para 3.g.1",
    "trigger": "MRO is within the WHtR standard.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "body-comp-exceeds-whtr-within-bf",
    "title": "Body composition: exceeds WHtR, within body fat standards",
    "reference": "Item 8f",
    "template": "Directed Comment. Sect A, Item 8f: The MRO's current body composition evaluation is within standards.",
    "fields": [],
    "adverse": false,
    "order": 60,
    "requiredWording": "The MRO's current body composition evaluation is within standards.",
    "source": "MARADMIN 066/26 para 3.g.2",
    "trigger": "MRO exceeds WHtR but is within body fat standards by BIA or multi-site tape test (including physical performance considerations).",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "body-comp-not-within-standards",
    "title": "Body composition: not within standards",
    "reference": "Item 8e and 8f",
    "template": "Directed Comment. Sect A, Item 8e and 8f: The MRO completed a body composition evaluation with a height measurement of {height} inches and waist measurement of {waist} inches. The MRO's body fat percentage was {tape_pbf} percent using the multi-site tape test and {bia_pbf} percent using BIA. MRO is not within body composition standards.",
    "fields": [
      {
        "key": "height",
        "label": "Height (XX.X in)"
      },
      {
        "key": "waist",
        "label": "Waist (XX.X in)"
      },
      {
        "key": "tape_pbf",
        "label": "Tape body fat (XX)"
      },
      {
        "key": "bia_pbf",
        "label": "BIA body fat (XX.X)"
      }
    ],
    "adverse": true,
    "order": 60,
    "requiredWording": "The MRO completed a body composition evaluation with a height measurement of XX.X inches and waist measurement of XX.X inches. The MRO's body fat percentage was XX percent using the multi-site tape test and XX.X percent using BIA. MRO is not within body composition standards.",
    "source": "MARADMIN 066/26 para 3.g.3",
    "trigger": "MRO exceeds WHtR and the maximum allowable body fat and has NOT been granted a BCP assignment waiver (report ADVERSE).",
    "note": "Also combines with the Item 5a adverse comment (ch.5 para 10b(2) example). Enter both body fat values only if both methods were conducted; leave a method blank if it was not (MARADMIN 358/26 para 2.a.6-2.a.7). For a single-method case, confirm the wording with your reporting chain.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "body-comp-exemption-waiver",
    "title": "Body composition: exemption or waiver",
    "reference": "Item 8d-f",
    "template": "Directed Comment Sect A, Item 8d-f: The MRO has been granted a body composition evaluation exemption / waiver in accordance with {reference}.",
    "fields": [
      {
        "key": "reference",
        "label": "Authority: this MARADMIN (066/26) or MCO 6110.3A"
      }
    ],
    "adverse": false,
    "order": 60,
    "requiredWording": "The MRO has been granted a body composition evaluation exemption / waiver in accordance with [this MARADMIN] or [MCO 6110.3A].",
    "source": "MARADMIN 066/26 para 3.g.4",
    "trigger": "MRO has a reevaluation waiver or exemption from the body composition evaluation (pregnancy, postpartum, not carried to term - 358/26 para 4).",
    "note": "The prefix matches the MARADMIN text exactly, with no period after \"Directed Comment\". The reference field is the bracketed choice in the MARADMIN.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "body-comp-bcp-waiver",
    "title": "Body composition: outside standards, BCP assignment waiver",
    "reference": "Item 8e and 8f",
    "template": "Directed Comment. Sect A, Item 8e and 8f: The MRO completed a body composition evaluation with a height measurement of {height} inches and waist measurement of {waist} inches. The MRO's body fat percentage was {tape_pbf} percent using the multi-site tape test and {bia_pbf} percent using BIA. The MRO is outside of standards but has been granted a waiver.",
    "fields": [
      {
        "key": "height",
        "label": "Height (XX.X in)"
      },
      {
        "key": "waist",
        "label": "Waist (XX.X in)"
      },
      {
        "key": "tape_pbf",
        "label": "Tape body fat (XX)"
      },
      {
        "key": "bia_pbf",
        "label": "BIA body fat (XX.X)"
      }
    ],
    "adverse": false,
    "order": 60,
    "requiredWording": "The MRO completed a body composition evaluation with a height measurement of XX.X inches and waist measurement of XX.X inches. The MRO's body fat percentage was XX percent using the multi-site tape test and XX.X percent using BIA. The MRO is outside of standards but has been granted a waiver.",
    "source": "MARADMIN 066/26 para 3.g.5",
    "trigger": "MRO is outside standards but has been granted a BCP assignment waiver.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "body-comp-bia-incomplete",
    "title": "Body composition: BIA not completed in time",
    "reference": "Item 8e / 8f",
    "template": "Provide the directed comment (one of the above) based on the LAST reported official body composition evaluation.",
    "fields": [],
    "adverse": false,
    "order": 60,
    "requiredWording": null,
    "source": "MARADMIN 066/26 para 3.g.6",
    "trigger": "A BIA assessment is required but the unit has not completed it before the end of the reporting occasion.",
    "note": "The evaluation is incomplete and may not be used on the FITREP. The order prescribes no text beyond \"directed comment based on the last reported official body composition evaluation\". Confirm the Item reference with your reporting chain.",
    "author": "RS",
    "selectable": false,
    "prefixExempt": true
  },
  {
    "id": "body-comp-bcp-assigned",
    "title": "Assigned to the Body Composition Program",
    "reference": "Item 8f",
    "template": "Directed Comment. Sect A, Item 8f: The MRO has been assigned to the Body Composition Program.",
    "fields": [],
    "adverse": true,
    "order": 61,
    "requiredWording": "The MRO has been assigned to the Body Composition Program.",
    "source": "MCO 1610.7B ch.4 para 18b(6)(c) md:5006-5007; ch.5 para 10c(6)(c) md:6648-6649",
    "trigger": "MRO assigned to (or extended on) the Body Composition Program during the period (adverse).",
    "note": "MARADMIN 066/26 neither mentions nor revokes this comment. The MCO gives no Item reference; the tool uses 8f, so confirm it with your reporting chain. The legacy \"approved BCP waiver effective DD MMM YY\" wording is replaced by MARADMIN 066/26 para 3.g.5.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "body-comp-map-assigned",
    "title": "Assigned to the Military Appearance Program",
    "reference": "Item 8f",
    "template": "Directed Comment. Sect A, Item 8f: The MRO has been assigned to the Military Appearance Program.",
    "fields": [],
    "adverse": true,
    "order": 61,
    "requiredWording": "The MRO has been assigned to the Military Appearance Program.",
    "source": "MCO 1610.7B ch.4 para 18b(6)(c) md:5009-5010; ch.5 para 10c(6)(c) md:6651-6652",
    "trigger": "MRO assigned to the Military Appearance Program (adverse) or fails military appearance standards.",
    "note": "The MCO gives no Item reference; confirm it with your reporting chain. Para 18b(6)(c) also says to comment \"The MRO is not within body composition standards.\" when appearance standards are not met - the superseded wording applies only to body composition (MARADMIN 066/26).",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "body-comp-legacy-superseded",
    "title": "Legacy body composition wording (superseded)",
    "reference": "Item 8f",
    "template": "(superseded - do not generate)",
    "fields": [],
    "adverse": false,
    "order": 99,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 4h(6)(c) md:2634-2649; para 18b(6)(c) md:4994-5004",
    "trigger": "LEGACY (superseded by MARADMIN 066/26 para 3.g): \"MRO is exempt from body fat limits due to his/her PFT and CFT scores\" / \"MRO is within body fat limits due to the one percent allowance given for his/her PFT and CFT scores.\" / \"MRO has an approved BCP waiver effective DD MMM YY.\"",
    "note": "Physical performance considerations are now part of the 8f \"within standards\" comment (MARADMIN 066/26 para 3.g.2). Shown for reference only; use the current body composition comments.",
    "author": "RS",
    "selectable": false,
    "prefixExempt": true
  },
  {
    "id": "reserve-drill-attendance",
    "title": "SMCR drill attendance shortfall",
    "reference": "Item 8g",
    "template": "Directed Comment. Sect A, Item 8g: {explanation}",
    "fields": [
      {
        "key": "explanation",
        "label": "Drill attendance shortfall"
      }
    ],
    "adverse": false,
    "order": 70,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(6)(d) md:5012-5016",
    "trigger": "SMCR report with significant failure to meet required drill attendance.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "reserve-rt-omitted",
    "title": "RT report omitted, included in annual report",
    "reference": "Item 8g",
    "template": "Directed Comment. Sect A, Item 8g: Reserve training period {from} to {to} is included in this annual report.",
    "fields": [
      {
        "key": "from",
        "label": "RT from"
      },
      {
        "key": "to",
        "label": "RT to"
      }
    ],
    "adverse": false,
    "order": 71,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(6)(d) md:5017-5018; ch.3 para 4m(2) md:1544-1548",
    "trigger": "RT report omitted and its period included in the AR report.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "gysgt-status",
    "title": "Gunnery sergeant status (best qualified to fill)",
    "reference": "Item 8h",
    "template": "Directed Comment. Sect A, Item 8h: {recommendation}",
    "fields": [
      {
        "key": "recommendation",
        "label": "Grade (1stSgt or MSgt) the GySgt is best qualified to fill"
      }
    ],
    "adverse": false,
    "order": 72,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 4h(8)(c) md:2669-2675; para 18b(6)(e) md:5020-5026; MARADMIN 308/23 para 3(14)",
    "trigger": "Gunnery sergeant (Item 8h = F or M) except N/O, extended, or Item 7b reports.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "rs-ro-same-grade-mro-rs",
    "title": "RO comment: RS billet senior to MRO (same grade)",
    "reference": "Item 10/11",
    "template": "Directed Comment. Sect A, Item 10/11: The RS is serving in a billet senior to the MRO.",
    "fields": [],
    "adverse": false,
    "order": 80,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(7)(a) md:5030-5032",
    "trigger": "MRO is the same grade as the RS (RO writes it).",
    "note": "Comment is made by the RO (Section K / RO directed comment). Exact wording not prescribed.",
    "author": "RO",
    "selectable": false
  },
  {
    "id": "rs-ro-same-grade-rs-ro",
    "title": "RO comment: RO billet senior to RS (same grade)",
    "reference": "Item 10/11",
    "template": "Directed Comment. Sect A, Item 10/11: The RO is serving in a billet senior to the RS.",
    "fields": [],
    "adverse": false,
    "order": 81,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(7)(b) md:5033-5036",
    "trigger": "RS is the same grade as the RO.",
    "note": "Made by RO. Wording not prescribed.",
    "author": "RO",
    "selectable": false
  },
  {
    "id": "ro-assumed-rs-authority",
    "title": "RO assumed RS authority",
    "reference": "Item 10/11",
    "template": "Directed Comment. Sect A, Item 10/11: The RO has assumed RS authority because {reason}.",
    "fields": [
      {
        "key": "reason",
        "label": "Reason per ch.2 para 10e/10f"
      }
    ],
    "adverse": false,
    "order": 82,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(7)(c) md:5038-5040; ch.5 para 10c(7)(a) md:6660-6664",
    "trigger": "RO acting as RS (ch.2 para 10e, 10f).",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "reporting-chain-modified-cg",
    "title": "Reporting chain modified by commanding general",
    "reference": "Item 10/11",
    "template": "Directed Comment. Sect A, Item 10/11: The reporting chain was modified with the approval of {cg}.",
    "fields": [
      {
        "key": "cg",
        "label": "Commanding general who authorized"
      }
    ],
    "adverse": false,
    "order": 83,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(7)(d) md:5042-5044; ch.5 para 10c(7)(b) md:6666-6668",
    "trigger": "Commanding general approved a modification to the reporting chain.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "remedial-promotion",
    "title": "Remedial promotion",
    "reference": "Item 3a",
    "template": "Remedially Promoted {promotion_date}, DOR {dor}",
    "fields": [
      {
        "key": "promotion_date",
        "label": "Date promotion ceremony occurred (YYYYMMDD)"
      },
      {
        "key": "dor",
        "label": "Date of rank (YYYYMMDD)"
      }
    ],
    "adverse": false,
    "order": 84,
    "requiredWording": "Remedially Promoted YYYYMMDD, DOR YYYYMMDD",
    "source": "MCO 1610.7B ch.6 para 6 md:6988-7004",
    "trigger": "Remedial promotion (GC or DC occasion).",
    "note": "Example from the order: \"Remedially Promoted 20090602, DOR 20081001\". The MCO gives no Item reference; confirm it with your reporting chain.",
    "author": "RS",
    "selectable": true,
    "prefixExempt": true
  },
  {
    "id": "school-disenrolled-prerequisites",
    "title": "Disenrolled from school: prerequisites not met",
    "reference": "Item 3a",
    "template": "MRO was disenrolled from the school because he/she did not meet the required prerequisites.",
    "fields": [],
    "adverse": false,
    "order": 85,
    "requiredWording": "MRO was disenrolled from the school because he/she did not meet the required prerequisites.",
    "source": "MCO 1610.7B ch.5 para 6f(6)(a) md:6016-6023",
    "trigger": "MRO dropped from school because of lacking natural ability/aptitude/prerequisites (non-adverse).",
    "note": "No \"Directed Comment\" prefix/Item given in the order; report remains non-adverse.",
    "author": "RS",
    "selectable": true,
    "prefixExempt": true
  },
  {
    "id": "alcohol-second-occurrence-within-3-years",
    "title": "Alcohol misuse: second occurrence within 3 years",
    "reference": "Item 3a",
    "template": "Directed Comment. Sect A, Item 3a: Second or subsequent reportable alcohol misuse within three years of a previous occurrence. {circumstances}",
    "fields": [
      {
        "key": "circumstances",
        "label": "How the command determined the incident and circumstances"
      }
    ],
    "adverse": true,
    "order": 86,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.5 para 5f(2)(b)(3) md:5794-5797; 5f(2)(a)d md:5771-5778",
    "trigger": "Second/subsequent reportable alcohol misuse within three years of a previous occurrence (reported via DC).",
    "note": "Order says RS \"must include a directed comment stating as such\"; no exact wording.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "alcohol-second-occurrence-over-3-years",
    "title": "Alcohol misuse: second occurrence after 3 years",
    "reference": "Item 6b",
    "template": "Directed Comment. Sect A, Item 6b: Second or subsequent reportable alcohol misuse more than three years after a previous occurrence. {circumstances}",
    "fields": [
      {
        "key": "circumstances",
        "label": "Circumstances"
      }
    ],
    "adverse": true,
    "order": 87,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.5 para 5f(2)(b)(4) md:5799-5803",
    "trigger": "Second/subsequent reportable alcohol misuse more than three years after a previous occurrence (reported on next occasion).",
    "note": "The order prescribes no wording or Item reference. Confirm with your reporting chain.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "mro-refuses-sign-section-j",
    "title": "MRO refuses to sign Section J",
    "reference": "Section J, Item 2",
    "template": "Directed Comment. Sect J, Item 2: The MRO was notified on {date} by {method} that the report was routed to them for review and signature. The MRO was counseled on the purpose of the statement and the ramifications of not signing the report. The MRO still refused to sign after communication and counseling.",
    "fields": [
      {
        "key": "date",
        "label": "Date of notification"
      },
      {
        "key": "method",
        "label": "Method of communication"
      }
    ],
    "adverse": true,
    "order": 90,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(8)(a) md:5048-5051; ch.5 para 10c(8)(a) md:6673-6684",
    "trigger": "MRO refuses to sign Section J item 2 (adverse report).",
    "note": "Made by RS in section I. Three things required (notified with date+method; counseled; still refused). Wording not prescribed - template follows the three listed items.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "mro-statement-missing",
    "title": "MRO statement indicated but not received",
    "reference": "Section J, Item 2",
    "template": "Directed Comment. Sect J, Item 2: The MRO indicated a statement was attached; no statement was received within the prescribed time frame.",
    "fields": [],
    "adverse": true,
    "order": 91,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(8)(b) md:5053-5054; ch.5 para 10c(8)(b) md:6686-6687; ch.5 md:6175-6183",
    "trigger": "MRO indicated a statement is attached but none was included.",
    "note": "RS must also forward to RO and inform RO. Wording not prescribed.",
    "author": "RS",
    "selectable": true
  },
  {
    "id": "ro-mro-refuses-sign-section-k",
    "title": "RO comment: MRO refuses to sign Section K",
    "reference": "Section K, Item 6",
    "template": "Directed Comment. Sect K, Item 6: The MRO was notified on {date} by {method} that the report was routed to them for review and signature. The MRO was counseled on the purpose of the statement and the ramifications of not signing the report. The MRO still refused to sign after communication and counseling.",
    "fields": [
      {
        "key": "date",
        "label": "Date of notification"
      },
      {
        "key": "method",
        "label": "Method"
      }
    ],
    "adverse": true,
    "order": 92,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(9)(c) md:5074-5078; ch.5 para 10c(9)(a) md:6691-6703",
    "trigger": "MRO refuses to sign Section K item 6 (RO comment) - made in Section K item 4 by the RO.",
    "note": "Location: Section K item 4 (RO), not section I.",
    "author": "RO",
    "selectable": false
  },
  {
    "id": "ro-insufficient-observation",
    "title": "RO comment: insufficient observation",
    "reference": "Section K, Item 1",
    "template": "Directed Comment. Sect K, Item 1: {explanation}",
    "fields": [
      {
        "key": "explanation",
        "label": "Insufficient observation"
      }
    ],
    "adverse": false,
    "order": 93,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(9)(a) md:5058-5059",
    "trigger": "RO does not have sufficient observation to evaluate the MRO.",
    "note": "Location: Section K item 4.",
    "author": "RO",
    "selectable": false
  },
  {
    "id": "ro-do-not-concur",
    "title": "RO comment: do not concur",
    "reference": "Section K, Item 2",
    "template": "Directed Comment. Sect K, Item 2: Do not concur with the RS's mark of \"{mark}\" in section {section}; {reason}; more accurate mark is {correct_mark}.",
    "fields": [
      {
        "key": "mark",
        "label": "RS mark"
      },
      {
        "key": "section",
        "label": "Section/attribute (e.g. D-2)"
      },
      {
        "key": "reason",
        "label": "Reason (understated/inflated)"
      },
      {
        "key": "correct_mark",
        "label": "More accurate mark"
      }
    ],
    "adverse": false,
    "order": 94,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 18b(9)(b) md:5065-5072",
    "trigger": "RO marks Do Not Concur (Section K item 2).",
    "note": "Example text in the order: Do not concur with the RS's mark of \"F\" in section D-2; justification lacks specificity and overstates the MRO's proficiency; more accurate mark is D. Location: Section K item 4.",
    "author": "RO",
    "selectable": false
  },
  {
    "id": "ro-chain-modified-unresolved-conflict",
    "title": "RO comment: chain modified, unresolved conflict",
    "reference": "Section K",
    "template": "The reporting chain for this report has been modified due to an unresolved conflict.",
    "fields": [],
    "adverse": false,
    "order": 95,
    "requiredWording": "The reporting chain for this report has been modified due to an unresolved conflict.",
    "source": "MCO 1610.7B ch.5 md:6432-6434",
    "trigger": "3OS modified the reporting chain due to an unresolved conflict (new RO).",
    "note": "New RO makes this comment in section K.",
    "author": "RO",
    "selectable": false,
    "prefixExempt": true
  },
  {
    "id": "ro-accelerated-promotion-concurrence",
    "title": "RO comment: accelerated promotion concurrence",
    "reference": "Section K",
    "template": "Directed Comment. Sect K: I {concur_or_nonconcur} with the RS's recommendation for accelerated promotion.",
    "fields": [
      {
        "key": "concur_or_nonconcur",
        "label": "concur / do not concur / can neither concur nor non-concur (insufficient knowledge)"
      }
    ],
    "adverse": false,
    "order": 96,
    "requiredWording": null,
    "source": "MCO 1610.7B ch.4 para 4g(4)(e) md:2367-2375",
    "trigger": "RS recommended accelerated promotion; RO must concur or non-concur (not adverse).",
    "note": "Separate from Section K item 2 mark. Wording not prescribed.",
    "author": "RO",
    "selectable": false
  },
  {
    "id": "promotion-accelerated",
    "title": "Accelerated promotion recommendation",
    "reference": "Item 7",
    "template": "I recommend that the MRO be considered for promotion ahead of contemporaries.",
    "fields": [],
    "adverse": false,
    "order": 900,
    "requiredWording": "I recommend that the MRO be considered for promotion ahead of contemporaries.",
    "source": "MCO 1610.7B ch.4 para 4g(4)(d) md:2357-2359; para 18b(5)(b) md:4954-4957",
    "trigger": "RS recommends accelerated promotion (no Item 7 block marked).",
    "note": "Entered at the CONCLUSION of the Directed Comments; with a separate addendum page of rationale (para 16). Order given for this statement has no \"Directed Comment\" prefix text in the order.",
    "author": "RS",
    "selectable": true,
    "prefixExempt": true
  }
];
