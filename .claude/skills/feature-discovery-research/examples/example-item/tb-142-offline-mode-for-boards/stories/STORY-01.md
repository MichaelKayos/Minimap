---
id: STORY-01
type: story-proposal
title: Open a recently viewed board while offline on mobile
status: proposal
priority: must
size: unknown
opportunities:
  - O-01
evidence:
  - E-001
  - E-004
  - E-005
  - E-006
  - E-012
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on: []
tags:
  - fictional-example
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-01: Open a recently viewed board while offline on mobile

## User story

When I am at a site or on a train without signal, I want to open a board I looked at recently, so I can see my next cards without a paper copy. People in this situation lose sight of their plan today [signal] (E-004, E-005, E-006).

## Context

Serves O-01. Its value assumption A-01 is tested before building, by EXP-01, not by this story. The released mobile app already keeps the full card data of the ten most recent boards on the device but shows an error offline [fact] (E-001, E-012); showing it read-only needs no change to the sync layer [inference] (E-001, E-002 via F-009). Findings F-001, F-007, F-009, F-012.

INVEST: independent; negotiable (which fields are shown is open); valuable (O-01); estimable once the mobile team has looked at the load path, hence size unknown; small (one platform, read-only); testable.

## Acceptance criteria

1. Given the mobile app has no connection and the board was opened on this device among the last ten boards, when I open it, then its cards are shown with title, status, assignee and due date.
2. Given the mobile app has no connection, when I open a board that is not on the device, then I see that this board is not available offline, as a word, not only an icon.
3. Given the board is shown offline, when the connection returns, then the board reloads with current data without my action.

## Non-functional criteria

- Given a user signs out, when the app is opened offline, then no board data of that user is readable; from F-014 (E-001, E-013).
- Given an admin removes the user from the workspace while the device is offline, when the device reconnects, then the cached boards of that workspace are deleted before any of them is shown; whether this holds today is [unknown] (F-014) and is tested by EXP-04 before release (A-04, tested by EXP-04).

## Priority

must — the first slice fails without it.

## Size

unknown — no comparable change in the repository; the mobile team's estimate is missing.

## Dependencies

- None inside this item. Technical prerequisite: the existing snapshot cache (F-007).

## Evidence

- (E-001) snapshot with full card data exists, released in 2.8.0
- (E-004, E-005, E-006) users without signal lose sight of their boards
- (E-012) today's offline behavior: error screen

## Linked opportunities

- O-01 I can't see my board when I have no signal, in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to backlog/epics/tb-142-offline-mode.md: splits — first slice of the offline mode: read-only viewing on mobile; editing and web/desktop are later or out.
