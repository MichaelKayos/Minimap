---
id: EXP-02
type: experiment
title: Can queued offline status changes be applied without losing concurrent changes?
status: proposed
assumptions:
  - A-03
assumption_kind: feasibility
method: spike
success_criterion: In 50 scripted replays of a status change queued offline against a concurrent change of the same card, no change is lost and every conflict is recorded
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence:
  - E-002
  - E-011
tags:
  - fictional-example
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-02: Can queued offline status changes be applied without losing concurrent changes?

## Assumptions tested

- A-03 [hypothesis] Status changes made offline can be queued and applied later without losing a concurrent change by another member — importance medium, evidence level none (E-002 shows last-write-wins today; E-011 shows the failure mode at an alternative)

## Method

Time-boxed spike on a branch of the sync layer: an offline queue for status changes only, replayed on reconnect with a per-field version check. A test script creates a status change offline on one client and a concurrent status change on another, then reconnects; repeated 50 times with random ordering.

## Success criterion

- Success: in 50 scripted replays of a status change queued offline against a concurrent change of the same card, no change is lost and every conflict is recorded.
- Failure: any lost change, or a conflict applied without a record.
- Inconclusive: fewer than 50 replays within the time box, or a test script that does not produce concurrent changes.

## Sample

The sync layer at the commit the spike starts from; status field only; one web and one mobile client.

## Timeline

Time box of five working days for one engineer; not before the first slice is decided.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: the later slice "mark a card done while offline" (STORY-03) can be planned; A-03 rises to some.
- If it fails: offline changes stay out of scope; STORY-03 is withdrawn or re-shaped.
- If it is inconclusive: STORY-03 stays `later`; rerun with a longer time box when phase 2 is planned.
