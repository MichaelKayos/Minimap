---
id: EXP-01
type: experiment
title: Do field-service users need to see their board without signal?
status: concluded
assumptions:
  - A-01
assumption_kind: desirability
method: interview
success_criterion: At least 5 of 8 field-service participants describe a situation in the last month in which they needed to see their board without signal
iteration: ITER-02
requires_po_review: true
result: Met - 7 of 8 participants described such a situation (P5 none); finding capped at medium (participants recruited by the product owner, not replicated)
outcome: supported
evidence:
  - E-004
  - E-005
  - E-006
  - E-014
tags:
  - fictional-example
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-01: Do field-service users need to see their board without signal?

## Assumptions tested

- A-01 [hypothesis] People who work away from reliable connectivity need to see their boards (open cards, due dates, assignees) while offline — importance high, evidence level some (E-004, E-005, E-006)

## Method

Interview about past behavior, held in the same sessions as the prototype test [EXP-03](EXP-03.md) and scored separately. Each participant is asked about the last time they could not reach their board: when, where, what they needed to see, what they did instead. A last question asks what they would have changed on the board at that moment (input for A-02, not part of the criterion). The interviewer asks before the participant sees the prototype, so the prototype does not suggest the answer.

## Success criterion

- Success: at least 5 of 8 field-service participants describe a situation in the last month in which they needed to see their board without signal.
- Failure: 3 or fewer describe such a situation. A-01 is then contradicted for field-service users and the read-only first slice loses its basis.
- Inconclusive: exactly 4 of 8, or fewer than 6 sessions held. A rerun with a sample drawn by a stated rule is a new experiment.

## Sample

8 technicians or dispatchers from existing field-service customer accounts, recruited by the product owner; one segment only; stated past behavior, no observation in the field.

The sample is recruited by a stakeholder, so a finding from the result is capped at medium. Replication that would lift the cap: the same question to participants drawn by the research lead from the accounts behind support tickets tagged "offline", or usage data of the first slice (data-analysis).

## Timeline

Two weeks including recruiting, shared with EXP-03; effort [unknown].

## Result

Concluded 2026-04-15, notes handed over by the product owner on 2026-04-16 and minted in step 3 of ITER-02.

- Outcome: supported. 7 of 8 participants described a situation in the last month (at least 5 required); P5 described none [observation] (E-014).
- Side answers, not part of the criterion: 3 of 8 would also mark cards done offline, e.g. (E-016), while others would change cards later, e.g. (E-015).
- Finding F-017, confidence medium (capped: PO-recruited sample). On its own it would leave A-01 at some, marked "criterion met (EXP-01)"; A-01 is strong in ITER-02 because F-001 rose to high with the support export (E-017).

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: A-01 counts as supported; with value evidence available, the read-only first slice can move to `go`, at most at confidence medium until the result is replicated.
- If it fails: the read-only slice loses its basis; re-open the opportunity tree towards O-02 (recording work offline) or `research-more`.
- If it is inconclusive: A-01 stays testable and the recommendation stays `reshape`; rerun with a sample drawn from the support tickets.
