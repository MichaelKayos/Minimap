---
id: EXP-03
type: experiment
title: Can field-service users find their next cards on a read-only offline board?
status: concluded
assumptions:
  - A-07
assumption_kind: usability
method: prototype-test
success_criterion: At least 5 of 8 field-service participants find their next three cards in a read-only offline board prototype without help
iteration: ITER-02
requires_po_review: true
result: Met - 7 of 8 participants found their next three cards without help (P2 needed help); finding capped at medium (PO-recruited sample, prototype, not replicated)
outcome: supported
evidence:
  - E-014
tags:
  - fictional-example
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-03: Can field-service users find their next cards on a read-only offline board?

## Assumptions tested

- A-07 [hypothesis] Field-service users find their next cards on a read-only offline board without help — importance high, evidence level none (F-012, F-013)

## Method

Prototype test in the same sessions as [EXP-01](EXP-01.md), after its interview part. A clickable prototype of the mobile app shows a board in an offline, read-only state with a last-update time. Each participant gets the task "find the next three cards you would work on" without guidance; the moderator notes whether help was needed and what the participant looked at first.

## Success criterion

- Success: at least 5 of 8 field-service participants find their next three cards without help.
- Failure: 3 or fewer find them without help. A-07 is then contradicted and STORY-01 and STORY-02 are redesigned before build.
- Inconclusive: exactly 4 of 8, or fewer than 6 sessions held, or a prototype that differs from the read-only state of STORY-01 and STORY-02.

## Sample

The 8 participants of EXP-01: technicians or dispatchers from existing field-service customer accounts, recruited by the product owner.

Recruited by a stakeholder and a prototype, so a finding from the result is capped at medium. Replication that would lift the cap: task success in the first slice itself, measured with the instrumentation of STORY-04, or a second round with participants drawn by a stated rule.

## Timeline

Shared with EXP-01; effort [unknown].

## Result

Concluded 2026-04-15, from the same notes as EXP-01.

- Outcome: supported. 7 of 8 participants found their next three cards without help (at least 5 required); P2 needed help [observation] (E-014).
- Side observation, not part of the criterion: 4 of 8 looked for when the board was last updated before trusting it (E-014).
- Finding F-025, confidence medium (capped: PO-recruited sample, prototype). A-07 rises from none to some, marked "criterion met (EXP-03)".

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: A-07 counts as supported; STORY-01 and STORY-02 keep their criteria.
- If it fails: redesign the offline state before build; the recommendation cannot be `go` until a new test meets a criterion.
- If it is inconclusive: A-07 stays testable; the first slice may still retire it through STORY-02's acceptance criteria and STORY-04's measurement before release.
