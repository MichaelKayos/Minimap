---
name: review-plan
description: Independent read-only review of a plan before it costs anything - is the problem proven, can the hypothesis be refuted, are requirements necessary, unambiguous, testable and consistent, does the design cover them. Use before a discovery or requirements gate, or when asked to challenge a plan ("Plan prüfen", "Anforderungen reviewen", "Annahmen hinterfragen", "gegenlesen").
---

# Review a plan independently

You did not write this plan. If you did, or if its author's reasoning is in your context, start a fresh read-only subagent with the path, the mode and this skill, and pass its findings on unchanged.

## Contract

| | |
|---|---|
| Trigger | A gate G1 to G4 is due, or doubt about a plan |
| Preconditions | The plan exists and its author is done |
| Required input | Path of the plan, mode `problem`, `anforderungen` or `loesung` |
| Optional input | Dossier, clickdummy, ADR |
| Tools | File reading and search only |
| Allowed | Read. Not: edit anything, fill gaps yourself, take the decision |
| Output | Findings P0 to P2, open questions, a recommendation for the gate |
| Artifacts | None; the caller records the result in `## Gates` |
| Quality | Each finding quotes the place, says what goes wrong if it stays, and what would settle it |
| Stop | A required section is missing: that is the first P0; review what is there |
| On failure | A source cannot be opened: count the claim as unproven |
| Verification | Open every source a P0 depends on yourself |
| Next | Back to the author's skill with P0 or P1, otherwise the gate |

## Modes

- **problem** (G1, G2): Is the problem observed or only asserted? Would another solution also fit it? Can the hypothesis be refuted by something we can see? Is the goal an outcome or a delivery in disguise? What evidence against it was left out?
- **anforderungen** (G3): For each ID: necessary (what breaks without it), unambiguous (can you write two different implementations?), testable, free of solution, sourced. For the set: contradictions, gaps for failure, interruption, concurrency and rights, quality requirements without a limit, scope beyond the hypothesis.
- **loesung** (G4): Walk each must-requirement through the design. Which step, state or message is missing? Does the design add things nobody required? Was it tried by someone who did not build it, and what did they fail at? Keyboard, words instead of colour only, contrast, both languages.

## Report

```markdown
Empfehlung: erfüllt | nicht erfüllt — <ein Satz>

| # | Stufe | Stelle | Befund | Folge | Klärt sich durch |
| --- | --- | --- | --- | --- | --- |
```

P0 blocks the gate, P1 should be settled before the next phase, P2 is a hint. No finding is a valid result; then name what you checked.

Done when: every item of the mode was checked and is either a finding or listed as checked.
