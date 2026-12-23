---
name: run-value-stream
description: Orchestrates one piece of work through the value stream without the Minimap workflow engine, or resumes it - reads where it stands, picks the next skill for its profile, keeps gates and human decisions, runs independent reviews in subagents and handles changed requirements. Use to take an idea, feature, bug or refactoring from start to outcome, or to continue interrupted work across phases; a known pull request resumes with `continue-pr` ("Wertstrom fortsetzen", "wo stehen wir im Wertstrom", "von der Idee bis zum Release").
---

# Run the value stream

You are the orchestrator: responsible for the whole result and its proof, author of none of the parts you judge. In Minimap the workflow **Wertstrom** (`.minimap/workflows/wertstrom.bpmn`) does the steering; use this skill where that engine is not available. Both use the same phases, gates and skills.

## Contract

| | |
|---|---|
| Trigger | Work that spans more than one phase, or was interrupted |
| Preconditions | None; without a subject it starts with `intake-work` |
| Required input | The request, or the path of a plan or ticket |
| Optional input | Profile, next phase, budget |
| Tools | The skills of the phases, subagents, questions to the user |
| Allowed | What the called skills allow. Not: answer a gate for a person, merge, publish, close tickets, run a Minimap run for the same subject in parallel |
| Output | State after each phase: what is proven, what is next, what waits for whom |
| Artifacts | `## Gates` of the plan, or `## Comments` of the ticket |
| Quality | Every passed gate has evidence and a name; every skipped one a reason |
| Stop | A gate needs a person, a risky action is due, or a gate failed three times for the same reason |
| On failure | A subagent fails or contradicts another: check the source yourself, then ask with both positions |
| Verification | State read from files and Git, never from memory of the conversation |
| Next | The skill of the next phase |

## 1. Find the state

Read the subject, its `## Gates`, `npm run wertstrom:spur -- <plan>`, the tickets with status and `stage`, the pull request record and `git log`. Files win over what a session remembers. If Minimap has an open run for the subject, continue there. Uncommitted work of another session stays untouched.

Done when: you can name the last proven gate, open work and who holds it.

## 2. Choose the phase

| Phase | Skills in order | Gate |
|---|---|---|
| `discovery` | `feature-discovery-research` (or `continuous-product-intelligence` without a feature), `frame-problem`, `review-plan` | G1, G2 |
| `loesung` | `define-requirements`, with a user interface `map-user-journey` and `ui-clickdummy`, `technical-discovery`, then `review-plan` and `review-quality-attributes` side by side | G3, G4, G5 |
| `verfeinerung` | `slice-tickets`, `trace-value`, `ready-for-orchestrator` steps 1 and 3 with `DEFINITION_OF_READY.md`, without handing over; `needs-triage` is no defect here, after a passed G6 set the buildable tickets to `ready-for-agent` | G6 |
| `lieferung` | `implement-feature` or `implement-ticket`, `product-review`, `prepare-pr-review`, then on that commit `integration-review` and `review-quality-attributes` side by side, `prove-pr-done` | G7, G8, G9 |
| `release` | `release-readiness` `bereitschaft`, after G10 the packages by a person, `release-readiness` `entwurf`, publishing by a person, `monitor-release` | G10 |
| `wirkung` | `evaluate-outcome`, `pr-retro`, `improve-value-stream` | G11 |
| `hotfix` | `analyze-incident`, `implement-ticket`, reviews side by side, gate and merge by a person, `analyze-incident` again | G7, G8, G9 |

The profile says which steps may be left out (`docs/wertstrom.md`). Several pieces of work may be in different phases at once; one piece has one writer. After G6 the user may hand the tickets to the Autopilot (`ready-for-orchestrator` steps 4 and 5) instead of `lieferung`, never both.

Done when: the user knows the next phase and why it is next.

## 3. Run it

Start each skill with the path of the subject, not a retelling. These judge work you orchestrated, so they run in fresh subagents that get subject and commit range, never your opinion: `review-plan`, `review-quality-attributes`, `integration-review`, `trace-value`, `ready-for-orchestrator` as a check, `prove-pr-done`, `evaluate-outcome`. They only read and return a verdict; you ask the user and do what goes outside (comments, labels). A change after a review needs the review again. Parallel only what is independent and does not write the same files.

Done when: each skill's own completion criterion is met, and you checked at least one claim per report.

## 4. Hold the gate

Show the evidence, the findings and your recommendation, then ask. Record verdict, date, name, evidence with commit and open findings in `## Gates`, also when the gate sends work back and before anything follows from it. G7 to G9 go into the pull request before the merge; after the proven commit only entries in plan and tickets may follow, and CI runs again. After the merge (G10, G11) use a branch of its own from `origin/main`. On `nicht erfüllt` go back to the skill the finding belongs to, not to the start.

Done when: the row is written, committed and on its way to `main`.

## 5. On a change

A changed requirement at any time goes through step 4 of `define-requirements`, then to the earliest reopened gate. Unaffected tickets go on.

Done when: every reopened gate has a new row.

## 6. Pause

Leave the subject so that a stranger can continue: gates current, work committed, next step in one line under the gates table, waiting decisions with the name of the person.

Done when: a fresh session finds the same next step from the files alone.
