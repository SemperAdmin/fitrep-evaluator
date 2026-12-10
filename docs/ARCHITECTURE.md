# Architecture Overview

This is a **static, client-only** proof-of-concept. There is no backend, no
database and no authentication. One Reporting Senior drafts one FITREP at a
time. The draft and the settings are kept on this device only, in two
local-storage keys (`fitrep.draft.v1`, CHARTER-AMENDMENT-002.md, and
`fitrep.settings.v1`, CHARTER-AMENDMENT-003.md), so a reload does not lose work.

Any prior documentation describing an Express backend, login flow, GitHub
storage, IndexedDB, or a "unified storage" layer is obsolete; that code was
deleted. The runtime guards in `js/config.js` block `fetch`, `XMLHttpRequest`, `WebSocket`, `EventSource`, `navigator.sendBeacon` and every storage
write except the two keys above, so the charter (`PoC-CHARTER.md`, as amended)
is enforced in code, not just on paper. The deployed build has no network
exception: GunnyBot, the GenAI.mil assistant whose loopback helper exception is
described in CHARTER-AMENDMENT-001.md, is a planned capability, disabled and
absent from every deployed build (POA&M 05). `scripts/build.mjs` leaves
`js/gunnybot/` out and cuts the `@genai-start`/`@genai-end` regions unless the
build-time flag `GENAI_ENABLED` is `true`; the GunnyBot menu then shows the
notice from `js/gunnybotNotice.js` only. The static-only hosting and the exports are recorded in CHARTER-AMENDMENT-004.md.

## How it loads

`index.html` loads ~25 plain `<script>` tags in a fixed order — no bundler, no
ES modules. `scripts/build.mjs` only assembles the published `dist/` folder
and cuts the GenAI regions; it does not bundle. Load order is a live dependency. The charter guards
and consent/banner scripts load first in `<head>`; the methodology engine
modules load at the end of `<body>`.

```mermaid
flowchart TD
    subgraph Head["index.html &lt;head&gt; (load first)"]
        CFG[js/config.js<br/>network + storage guards]
        BAN[js/pocBanner.js<br/>forced acknowledgment]
        LEGAL[js/legalConsent.js<br/>clickwrap ToS]
        FIX[js/syntheticFixture.js<br/>synthetic-only data]
    end
    subgraph Body["index.html end of &lt;body&gt;"]
        DATA[constants / data / militaryData]
        UTIL[utils / validation]
        ENGINE[evaluation / sectionI / directedComments]
        UICTRL[navigation / modals / app]
    end
    CFG --> BAN --> LEGAL --> FIX --> DATA --> UTIL --> ENGINE --> UICTRL
```

## State

All evaluation state is IIFE-scoped inside `js/evaluation.js`
(`evaluationResults`, `currentTraitIndex`, etc.) and exposed read-only through
`EvaluationAPI.state`. A few mutable objects (`evaluationResults`,
`evaluationMeta`, `allTraits`) are shared across modules via `window`.

`js/persistence.js` (`window.FitrepDraft`) autosaves the evaluation in progress
to `fitrep.draft.v1` about a second after each change, offers to resume or
discard it when the page opens, and downloads or loads the same data as a
`.json` file from the File menu. A `beforeunload` guard in `js/evaluation.js`
warns before leaving only when an evaluation is in progress and the draft could
not be saved. The GenAI.mil key is never part of the draft.

## Flow

```mermaid
sequenceDiagram
  participant U as Reporting Senior
  participant B as Browser (this device)

  U->>B: Acknowledge PoC banner + accept ToS
  U->>B: Enter synthetic identifiers (setup)
  loop 13 attributes, or 14 when Section H applies (Sections D-H)
    B-->>U: Show B/D/F word pictures for the attribute
    U->>B: Mark does-not-meet / meets / surpasses + write justification
  end
  B-->>U: Review screen
  U->>B: Directed comments, then generate Section I narrative
  B-->>U: Summary (raw average shown only here), Export: print, copy, text, keying checklist
```

## What is intentionally absent

Sections A-C, MRO acknowledgment (Section J), the Reviewing Officer's evaluation
(Section K), RS profile / relative value, and any HQMC submission path are out
of scope by design; see `PoC-CHARTER.md`. The tool records nothing for Section K.
GunnyBot's "RO: draft Section K" dialog (GENAI_ENABLED builds only, never
deployed) would draft advisory text from notes the Reviewing Officer types into
the dialog; the notes are not stored, and nothing is written into the
evaluation, the draft or the export.
