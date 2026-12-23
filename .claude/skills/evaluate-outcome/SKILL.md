---
name: evaluate-outcome
description: Compares what a released change caused with the goal and hypothesis of its plan, from evidence that exists, and prepares the decision to keep, extend, change or remove it. Use when a goal's date is reached, after feedback on a release, or when asked whether something was worth it ("Wirkung prüfen", "Outcome", "hat es geholfen", "Nutzen auswerten").
---

# Evaluate the outcome

Released is an output. This skill asks whether anything changed for the user. If you built or orchestrated this work, or its author's reasoning is in your context, start a fresh read-only subagent with the path and this skill and pass its result on unchanged. You then write it down.

## Contract

| | |
|---|---|
| Trigger | The date in the plan's goal is reached, or enough feedback has arrived |
| Preconditions | The change is in a published version, or in use by the team |
| Required input | Path of the plan |
| Optional input | Feedback, usability notes, `monitor-release` report |
| Tools | File reading, `gh` read-only, `npm run metriken`, questions to the user |
| Allowed | Edit the section Wirkung and the gate row G11. Not: change the goal afterwards, invent users or numbers. The work is already on `main`: edit on a branch of its own from `origin/main` (`start-pr`) and offer the pull request |
| Output | Recommendation erreicht, teilweise, verfehlt or unbekannt, and what follows |
| Artifacts | `## Wirkung` of the plan; new ideas under `.scratch/ideen/` |
| Quality | Goal and baseline as written before the build; evidence against is included |
| Stop | No observation is possible yet: `unbekannt`, with the next date and what will be observed |
| On failure | The plan has no measurable goal: say so; that is a finding for `improve-value-stream` |
| Verification | Someone other than the builder judges the evidence; G11 by the user |
| Next | `improve-value-stream`; `frame-problem` on `verfehlt`; `intake-work` for new opportunities |

## 1. Recall the promise

Quote hypothesis, baseline, target and date from the plan and its Git history. A goal changed after the build counts as it was before.

Done when: you know what would count as refuted.

## 2. Gather evidence

Observed use, feedback, defects, support questions, the team's own use. Mark each as observed, reported or assumed and name the number of people. Keep process numbers (lead time, tickets) out of it: they say nothing about value.

Done when: there is evidence for and against, or the search for it is described.

## 3. Judge

Compare with the target and name other explanations. Few observations allow a tendency, not a percentage.

Done when: the verdict follows from the evidence and says how sure it is.

## 4. Propose what follows

Keep, extend, change or remove, each with cost. Removing is a valid result. New opportunities become ideas.

Done when: `## Wirkung` holds promise, evidence, verdict and proposal, and the user can decide G11.
