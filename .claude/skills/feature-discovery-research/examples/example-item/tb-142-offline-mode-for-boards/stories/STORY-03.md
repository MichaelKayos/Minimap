---
id: STORY-03
type: story-proposal
title: Mark a card done while offline (later slice)
status: proposal
priority: later
size: unknown
opportunities:
  - O-02
evidence:
  - E-002
  - E-005
  - E-008
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on:
  - STORY-01
tags:
  - fictional-example
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-03: Mark a card done while offline (later slice)

## User story

When I finish a job at a site without signal, I want to mark its card done, so I can avoid typing my day back in at night. One technician re-enters work at night and one customer asks for editing offline [signal] (E-005, E-008).

## Context

Serves O-02. Depends on A-03 [hypothesis] (A-03, tested by EXP-02): today the sync layer applies changes last-write-wins without a queue [fact] (E-002). Planned after the first slice (STORY-01) and only if EXP-02 meets its criterion. Findings F-002, F-003, F-008, F-010.

## Acceptance criteria

1. Given the mobile app has no connection, when I mark a card done, then the card shows as done and as "waiting to sync".
2. Given a status change is waiting to sync, when the connection returns, then the change is saved and "waiting to sync" disappears.
3. Given another member changed the same card's status meanwhile, when my change syncs, then no change is lost and both members see the conflict [hypothesis] (A-03, tested by EXP-02).

## Non-functional criteria

- Given a queued change, when the app is closed and reopened offline, then the change is still queued; from F-008 (E-002), threshold [unknown].

## Priority

later — waits for EXP-02 and for use of the first slice.

## Size

unknown — depends on the result of EXP-02.

## Dependencies

- STORY-01
- EXP-02 (spike on queued status changes)

## Evidence

- (E-002) last-write-wins sync today
- (E-005, E-008) re-entering work, request for offline editing

## Linked opportunities

- O-02 in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to backlog/epics/tb-142-offline-mode.md: splits — later slice: status changes only, no content editing.
