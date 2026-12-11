---
id: STORY-02
type: story-proposal
title: See that an offline board is read-only and when it was last updated
status: proposal
priority: should
size: unknown
opportunities:
  - O-01
evidence:
  - E-009
  - E-012
  - E-014
  - E-019
iteration: ITER-02
requires_po_review: true
relation: splits
depends_on:
  - STORY-01
tags:
  - fictional-example
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-02: See that an offline board is read-only and when it was last updated

## User story

As a field technician looking at a board offline, I want to see that it is read-only and since when it is unchanged, so that I do not act on cards that changed in the meantime. In the prototype test 4 of 8 participants looked for the last update time before trusting the board [observation] (E-014).

## Context

Serves O-01. Users look for the age of an offline board [observation] (E-014, F-020). One alternative limits offline boards to viewing and shows a "Last synced" time, as the vendor states [fact] (E-009, E-019). Revised in ITER-02: evidence added, criteria unchanged. Today the app shows only an error offline [observation] (E-012).

## Acceptance criteria

1. Given a board is shown offline, when I look at it, then a label says "Offline — read-only" in words.
2. Given a board is shown offline, when I look at it, then I see the date and time the board was last updated on this device.
3. Given a board is shown offline, when I try to change a card, then nothing changes and I am told that changes need a connection.

## Non-functional criteria

- Given the offline label, when it is checked against the product's accessibility rules, then it is readable without color; threshold [unknown], from F-020 (E-014).

## Priority

should — the first slice is weaker without it.

## Size

unknown — depends on STORY-01's load path.

## Dependencies

- STORY-01

## Evidence

- (E-009) an alternative's read-only offline viewing
- (E-012) today's offline error screen
- (E-014) 4 of 8 participants looked for the last update time
- (E-019) the alternative's "Last synced" label

## Linked opportunities

- O-01 in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to backlog/epics/tb-142-offline-mode.md: splits — part of the read-only first slice.
