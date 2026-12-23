---
name: frame-problem
description: Turns evidence and a request into a decidable frame - problem, affected users, hypothesis, measurable goal, smallest useful scope (MVP) and an opportunity assessment. Use when a problem is vague, a solution arrives without its problem, a hypothesis or success measure is missing, or scope has to be cut ("Problem klären", "Hypothese", "MVP festlegen", "lohnt sich das", "Ziel definieren").
---

# Frame the problem

Keep three things apart: the **problem** (what hinders whom), the **outcome** (what would change for them) and the **output** (what we would build). A request usually brings only the last one.

## Contract

| | |
|---|---|
| Trigger | A subject without an accepted problem, hypothesis or goal |
| Preconditions | The plan exists (`intake-work`) |
| Required input | Path of the plan |
| Optional input | Research dossier, feedback, incident analysis, `PRODUCT.md` direction |
| Tools | File reading; questions to the user, one at a time |
| Allowed | Edit the plan's sections Problem, Hypothese, Ziel, Umfang. Not: requirements, tickets, code |
| Output | Problem, hypothesis, goal, scope, and a recommendation: weiter, forschen, parken, verwerfen |
| Artifacts | The plan; the idea's status only when the user drops it (`verworfen`) |
| Quality | Every statement has a source or says "Annahme"; the hypothesis can be refuted; the goal is not a delivery |
| Stop | The riskiest assumption cannot be judged from what is known: recommend `forschen` and name the question |
| On failure | Sources contradict each other: record both, do not pick silently |
| Verification | `review-plan <plan> problem` in a fresh context; G1 and G2 by the user |
| Next | `review-plan`, then `define-requirements`; on `forschen` `feature-discovery-research` |

## 1. Collect the evidence

Read the idea, dossier, feedback and the product as it is. List what is observed, what is claimed and what is assumed.

Done when: each statement you intend to use is on one of the three lists with its source.

## 2. Write the problem

Who, in which situation, what hinders them, how often or how badly, what they do today. No solution words. If you can only describe a missing feature, ask what the user tried to do.

Done when: someone who does not know the proposed solution could propose a different one.

## 3. Hypothesis and goal

"We believe that <change> for <users> leads to <outcome>. Refuted when <observation>." The goal names baseline, target, date and source. Minimap has no telemetry (`docs/metriken.md`): use what can be observed, such as a usability session, reported bugs or the user's own use. No baseline means "unbekannt", and getting it becomes the first step.

Done when: the refuting observation is something we could really see.

## 4. Cut the scope

The smallest increment that tests the hypothesis, plus what is left out on purpose. Prefer an existing capability, a changed text or a manual step over a new screen.

Done when: removing anything more would stop it from testing the hypothesis.

## 5. Assess and recommend

One line each on value, evidence, effort (rough), risk and strategic fit with `PRODUCT.md`; no invented score. Name the riskiest assumption. Recommend `weiter`, `forschen`, `parken` or `verwerfen` with the reason.

Done when: the plan holds the four sections, and the user has the recommendation for G1 and G2.
