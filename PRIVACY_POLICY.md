# Privacy Policy

**Effective Date:** June 2, 2026  
**Last Updated:** November 27, 2026

## 1. Introduction

This Privacy Policy describes how the FITREP Evaluator (hereinafter "the Application") collects, uses, and protects information. This Application is a publicly hosted tool designed to aid in military fitness report evaluation methodology using **synthetic data only**. It is not authorized to process, store, or transmit real Personally Identifiable Information (PII), Controlled Unclassified Information (CUI), or health information.

## 2. Scope and Applicability

This Privacy Policy applies to all users of the FITREP Evaluator. By using this Application, you acknowledge that:

- You understand this is a reference tool, not a system of record.
- You will not enter real Marine names, EDIPIs, ranks tied to identifiable individuals, evaluation periods, or performance narratives.
- You will use only the synthetic data fixture provided with this Application.

**If you cannot comply with these restrictions, you must not use this Application.**

## 3. Information We Collect

### 3.1 Form Input Data

When you use the evaluation methodology in the Application, you may enter the following information into web forms:

- **Marking Selections:** Your grade choices for trait evaluations (Does Not Meet, Meets, Surpasses)
- **Justification Text:** Narrative explanations of your marking decisions
- **Date Selections:** Reporting period date ranges
- **Section I Evaluations:** Written evaluations against synthetic evaluation criteria

### 3.2 Automatically Collected Technical Data

This Application does **not** automatically collect:

- Browser type, operating system, or device identifiers
- IP addresses or geolocation data (the Application itself does not; see Hosting below)
- Cookies or persistent identifiers
- Behavioral analytics or usage patterns
- Session tokens or authentication credentials

**Why?** The Application's own script (`js/config.js`) blocks network calls from the page. `XMLHttpRequest`, `WebSocket`, `EventSource` and `navigator.sendBeacon` have no allowed use: constructing the first three throws an error, and `sendBeacon` returns `false` without sending anything. `fetch` is blocked except for the exception below. The page loads no analytics, advertising or third-party scripts, and sends no telemetry. This is a safeguard against accidental use by the Application's own code, not a browser-enforced security boundary: other scripts on the page, or browser extensions, are not constrained by it. Loading the Application's own files from the hosting platform is ordinary page loading and is not affected.

**The one exception (CHARTER-AMENDMENT-001).** Only when the page itself is served from your own computer (`localhost`, `127.0.0.1` or `[::1]`), the opt-in assistant in section 6.1 may make two same-origin `fetch` calls to the local helper program running on that computer: `POST /api/v1/chat/completions` and `GET /api/v1/models`, with no query string. Any other method, path, origin or query is blocked, and on the hosted copies (cloud.gov and GitHub Pages) these calls are blocked too.

**Hosting.** The hosting platforms (cloud.gov and GitHub Pages) keep standard web server access logs, such as IP address, time, requested page and browser type, for operations and security. Semper Admin does not add tracking of its own.

## 4. Storage and Data Retention

### 4.1 Local Draft on Your Device

While you work, the Application keeps your evaluation in progress in your browser's memory and saves a copy of it in your browser's local storage, under one key, `fitrep.draft.v1`. The copy holds what you entered (setup details, marks and justifications, directed comments, Section I text) and where you are in the evaluation. It stays on your device, in this browser. No data is:

- Sent to any server
- Written to any other local storage key, sessionStorage, IndexedDB or cookies
- Backed up to cloud services
- Saved with your GenAI.mil key, which is never stored

The saved draft and the saved settings below are the only data the Application keeps. The draft is described in CHARTER-AMENDMENT-002.md.

### 4.1.2 Saved Settings

If you use Settings, the Application saves a second small item in your browser's local storage, under one key, `fitrep.settings.v1`. It holds only a default Reporting Senior name and rank that you choose to enter (used to pre-fill the setup card) and your light or dark mode choice. It stays on your device, in this browser, and is never sent anywhere. It never holds evaluation content or your GenAI.mil key. Use synthetic data only, including for the default name. It is described in CHARTER-AMENDMENT-003.md.

### 4.1.1 Download and Load

You may choose File > "Download my work (.json)" to save the same data as a file, and File > "Load from file" to read such a file back. Both happen in your browser and nothing is sent anywhere. The downloaded file goes where you put it, and protecting it is your responsibility. Use synthetic data only.

### 4.2 How to Delete Your Data

The saved draft stays until you remove it. To delete it:

- Click "Discard" on the resume line on the first page, or choose File > Start over
- For your settings, open Settings (the gear in the header) > Profile > "Clear my saved settings"
- Or clear this site's data in your browser's settings

Any file you downloaded is outside the Application. Delete it yourself.

The Application does not transmit your inputs and keeps no copy anywhere but your device.

## 5. How We Use Information

Any form inputs you enter are used **solely for the purpose of** this evaluation session in real-time. Specifically:

- To calculate trait grades based on your selection
- To display your justification text in the evaluation form
- To generate reports in the page (not sent anywhere; the draft kept on your device is described in section 4)

We do **not** use your information for:

- Marketing or profiling
- Sharing with third parties
- Long-term analytics
- Training machine learning models
- Any purpose beyond the active session

## 6. Third-Party Services and Data Sharing

**This Application does not integrate with, connect to, or share data with any third-party services, including but not limited to:**

- Cloud databases (Supabase, Firebase, AWS, Azure)
- Analytics platforms (Google Analytics, Mixpanel)
- Email or messaging services
- Payment processors
- Social media platforms
- Government systems (DADMS, DITPR-DON, Marine Corps databases)

**All computation occurs locally in your browser.** There is no backend server, no API calls, and no data transmission, with the one opt-in exception in 6.1.

### 6.1 Optional GunnyBot (GenAI.mil), Loopback Only

Under [CHARTER-AMENDMENT-001.md](CHARTER-AMENDMENT-001.md), the optional GunnyBot assistant works **only** when you run the local helper on your own computer and open the Application at `http://127.0.0.1:8768`. The cloud.gov and GitHub Pages copies never use it. The helper is not offered for download until the app has an approval to operate (CHARTER-AMENDMENT-005.md), so GunnyBot is currently unavailable to users of the hosted copies.

When you press Proofread with GunnyBot, Rewrite with GunnyBot, or Draft Section I with GunnyBot, the page sends the text of that field (and, for Draft, the trait grades and directed comments) with your GenAI.mil key to the helper. The helper forwards it to GenAI.mil and returns the result.

- The Marine name and evaluator name are never sent.
- Text shaped like an SSN or EDIPI needs your confirmation before it is sent. You are responsible for what you submit.
- Your key stays in page memory only. The helper stores and logs nothing.
- GenAI.mil processes the text under its own terms. GenAI.mil is authorized for CUI and PII, not PHI. This Application still takes synthetic data only.

## 7. Data Subject Rights

### 7.1 Right to Access

The Application holds no data about you on any server. The draft on your device is yours: you can view it in the Application, download it as a file, or clear it.

### 7.2 Right to Deletion

Choose File > Start over or click "Discard" for the draft, use "Clear my saved settings" for your settings, or clear this site's data in your browser. Nothing is held anywhere else.

### 7.3 Right to Correction

Edit your evaluation in the Application, or load a corrected file. Nothing is held anywhere else.

### 7.4 Right to Opt-Out

The Application does not use sessionStorage, IndexedDB, cookies or analytics, and its script blocks network calls (see 3.2). The exceptions are the local draft in 4.1 and the settings in 4.1.2, which you can clear at any time, and the opt-in GunnyBot call in 6.1.

## 8. Synthetic Data Requirement

**You must use only the synthetic data fixture provided with this Application.**

The fixture contains fictional Marines with placeholder identifiers (e.g., "MARINE_ALPHA_01", "MARINE_BRAVO_02") and is the only data this Application is meant to be used with. The Application does not check what you enter; the rule is yours to follow.

**Entering real data is a misuse of this tool, which is not an authorized system for government controlled information.** If you enter real data by mistake, use File > Start over (this clears the saved draft), use "Clear my saved settings" if you entered a name there, or clear this site's data in your browser. Reloading alone does not discard the saved draft.

## 9. Synthetic Data Disclaimer

All data shown in the Application is **synthetic and for demonstration purposes only.** No real person, real rank, real unit, real evaluation period, or real performance narrative is represented in the fixture or in any output of this Application.

## 10. Security and Data Protection

### 10.1 In-Transit Security

Because no data is transmitted over the network, there is no in-transit encryption requirement. Your browser's memory is not encrypted.

### 10.2 Browser-Level Controls

The Application enforces the following security controls at the browser level:

- Network calls are blocked by the Application's script: `fetch` (except the loopback exception in 3.2), `XMLHttpRequest`, `WebSocket`, `EventSource` and `navigator.sendBeacon`. A Content-Security-Policy in `index.html` also restricts the page to its own origin
- localStorage writes are blocked except the two keys `fitrep.draft.v1` and `fitrep.settings.v1`; sessionStorage writes are blocked
- The Application does not use IndexedDB, cookies, or a service worker
- No external scripts or third-party code is loaded

### 10.3 User Responsibility

You are responsible for:

- Not entering real PII, CUI, or regulated information
- Using this Application in a secure environment (not on public computers)
- Not taking screenshots or exporting output containing real names

## 11. Policy Updates

This Privacy Policy may be updated at any time without notice. Changes take effect immediately upon posting to this document. Continued use of the Application after changes constitutes acceptance of the updated policy.

## 12. Limitation of Liability

**THIS APPLICATION IS PROVIDED "AS-IS" WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, OR NON-INFRINGEMENT.**

The Application developer makes no representation regarding:

- The accuracy, completeness, or reliability of the evaluation methodology
- The suitability of output for any specific purpose
- Compliance with any regulation, policy, or guideline

**You use this Application at your own risk.**

## 13. No Personal Data Sale or Sharing

Because this Application collects no persistent personal data, there is no data to sell, share, or license to third parties. This policy applies even if local law (e.g., CCPA) permits data sales; we do not engage in data sales.

## 14. Contact and Complaints

For privacy questions or complaints, open an issue at https://github.com/SemperAdmin/fitrep-evaluator/issues (do not post real personnel data). This tool has no dedicated privacy office.

**This Application is not subject to standard Privacy Act procedures or FOIA requests.**

## 15. GDPR and CCPA Acknowledgments

### 15.1 GDPR (EU General Data Protection Regulation)

This Application is compliant with GDPR because:

- No personal data (in the GDPR sense) is collected or retained
- Inputs stay on your device only, in your browser's local storage, until you clear them (section 4)
- No data is shared with third parties
- No automated decision-making or profiling occurs
- No cookies or tracking identifiers are used

### 15.2 CCPA / CPRA (California Consumer Privacy Act / California Privacy Rights Act)

This Application is compliant with CCPA/CPRA because:

- No personal information is sold, shared, or retained
- No data is retained by the Application on any server; the draft kept in your own browser stays until you clear it
- Users can delete everything the Application holds themselves (File > Start over, Clear my saved settings, or clearing site data)
- No "Do Not Sell My Personal Information" link is required because no data is sold or shared

---

**End of Privacy Policy**
