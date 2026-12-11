---
id: STORY-04
type: story-proposal
title: Count offline board opens on mobile
status: proposal
priority: must
size: unknown
opportunities:
  - O-01
evidence:
  - E-012
  - E-017
iteration: ITER-02
requires_po_review: true
relation: splits
depends_on:
  - STORY-01
tags:
  - fictional-example
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-04: Count offline board opens on mobile

## User story

As the product owner of Tallyboard, I want to know how often boards are opened offline on mobile and by whom, so that I can judge the first slice against the success threshold I set before build. No threshold exists yet [unknown]; today no board opens offline at all [observation] (E-012).

## Context

The instrumentation story of the first slice. Serves O-01. The success metrics in the dossier (share of mobile board opens served offline, offline opens per active field-service user, support tickets tagged "offline" per quarter) have no evidenced target; the threshold is an open decision for the product owner before build. The support count has a baseline: 41 tickets tagged "offline" in Q1 2026 [signal] (E-017). The measurement also replicates EXP-01 and EXP-03 in real use, which would lift the cap on their findings (F-017, F-025).

INVEST: independent of STORY-02; negotiable (which events and dimensions); valuable (the decision after release needs it); estimable once the mobile team names the analytics events available, hence size unknown; small; testable.

## Acceptance criteria

1. Given a board is opened on mobile, when it is served from the device because there is no connection, then an event "board opened offline" is recorded with plan and platform, without board content.
2. Given a board is opened offline, when the user opens its last-update time, then an event records it.
3. Given the events of a quarter, when the product owner looks at the report, then it shows offline opens per active user by plan, next to the quarter's support tickets tagged "offline".

## Non-functional criteria

- Given an offline open, when the event is queued until the connection returns, then it carries no card title, description or assignee name; from F-014 (E-001, E-013).

## Priority

must — without it the first slice cannot be judged against its threshold.

## Size

unknown — the analytics events available in the mobile app were not inspected.

## Dependencies

- STORY-01

## Evidence

- (E-012) today's offline behavior: no board opens offline, so the baseline of offline opens is zero
- (E-017) support tickets tagged "offline" in Q1 2026, the baseline of the support metric

## Linked opportunities

- O-01 I can't see my board when I have no signal, in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to backlog/epics/tb-142-offline-mode.md: splits — part of the read-only first slice: its measurement.
