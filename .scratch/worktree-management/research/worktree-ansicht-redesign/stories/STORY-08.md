---
id: STORY-08
type: story-proposal
title: "Ticket in der Prüfspalte als Wort im Stand eines Worktrees"
status: proposal
priority: later
size: unknown
opportunities:
  - O-04
  - O-01
evidence:
  - E-115
  - E-039
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on:
  - STORY-01
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-08: Ticket in der Prüfspalte als Wort im Stand eines Worktrees

## User story

Als Entwickler, dessen Agent ein Ticket in die Prüfspalte gebracht hat, möchte ich im Stand des Worktrees „Ticket in Prüfung“ lesen, damit ich weiß, dass er auf meine Prüfung wartet. [hypothesis] (E-039)

## Context

Reiter und Ansicht kennen vom Ticket nur „erledigt“ (F-033); die Prüfspalte liegt im Workflow-Store, nicht in Git (A-18). Wichtig mit dem Autopiloten (planned, F-008). [observation] (E-115)

## Acceptance criteria

1. Given das Ticket des Besitzers steht in einer Prüfspalte, when ich Reiter oder Ansicht lese, then steht im Stand „Ticket in Prüfung“.
2. Given das Ticket ist erledigt, when ich lese, then steht wie heute „Ticket erledigt“.

## Non-functional criteria

- Given keine neuen Git-Befehle, when die Angabe gelesen wird, then nur aus dem Workflow-Store; from F-033 (E-115).

## Priority

later — hängt an der Frage, ob die Prüfspalte je Ordner sicher erkennbar ist.

## Size

unknown

## Dependencies

- STORY-01

## Evidence

- (E-115) ticketDone liest nur „erledigt“
- (E-039) Ende eines Autopilot-Laufs (planned)

## Linked opportunities

- O-04 in [opportunity-tree.md](../opportunity-tree.md)
- O-01 in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to pasted-2026-12-14: splits — Teil des Redesigns.
