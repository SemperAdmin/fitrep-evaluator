# Marking methodology

The FITREP Evaluator demonstrates a left-to-right marking framework intended to reduce grade inflation and confirmation bias. This page holds the method detail; the README has the short summary.

The application demonstrates a left-to-right FITREP marking framework intended to reduce grade inflation and confirmation bias.

- Start at the baseline trait grade.
- Step through each grade left to right against documented criteria.
- Advance one grade only when performance evidence supports the next standard.
- Stop when the evidence no longer supports advancement.

Each marking decision routes through one of three options: Does Not Meet, Meets, or Surpasses. Justifications are entered against synthetic Marines only. They are kept on this device in the draft (`fitrep.draft.v1`, CHARTER-AMENDMENT-002.md) until you start over or discard it, and they leave the device only in a file you download, text you export, or text you send to GunnyBot when it runs from the local helper.

## Synthetic Data Fixture

The application loads a static fixture file containing notional Marines with placeholder identifiers such as Marine Alpha-01, Marine Bravo-02, and so on. The fixture file resides at js/syntheticFixture.js and is loaded at startup. The app does not read it as an input source and does not check what you type: use of synthetic data only is a rule for users (PoC-CHARTER.md paragraph 4.a), not something the code enforces.
