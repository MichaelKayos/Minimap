---
id: STORY-03
type: story-proposal
title: "Den Hauptordner als eigenes Objekt zeigen"
status: proposal
priority: should
size: unknown
opportunities:
  - O-03
evidence:
  - E-112
  - E-065
  - E-058
  - E-005
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on: []
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-03: Den Hauptordner als eigenes Objekt zeigen

## User story

Als Entwickler, der im Hauptordner testet und zusammenführt, möchte ich in seiner Ansicht seinen Branch, ob er die Basis ist, seine offenen Änderungen und die Sessions dort sehen, damit er nicht wie ein halber Worktree wirkt. [signal] (E-065, E-058)

## Context

Bei sechs von sieben geprüften Werkzeugen ein eigenes Objekt (F-021); heute dieselbe Ansicht mit Lücken (F-010). Keine Worktree-Liste, die den Reiter wiederholt (F-089); kein Lebenszyklus-Schritt (F-078). [inference] (E-112, E-005)

## Acceptance criteria

1. Given der Hauptordner auf `main` ist Basis von drei Worktrees, when ich seine Ansicht öffne, then steht unter dem Namen „Hauptordner auf main“, das Wort, dass er die Basis ist, und die Zahl seiner offenen Änderungen.
2. Given die Ansicht des Hauptordners, when ich sie lese, then gibt es dort weder Zusammenführen noch Aufräumen noch Entfernen und keine Liste der Worktrees.
3. Given der Hauptordner steht auf einem anderen Branch als der Basis eines Worktrees, when ich seine Ansicht öffne, then nennt der Stand den ausgecheckten Branch als Wort.

## Non-functional criteria

- Given keine neuen Git-Befehle, when der Hauptordner gelesen wird, then nur aus heute gelesenen Daten; from F-059 (E-112).

## Priority

should — eigenes Anliegen des PO, gestützt durch Vorbilder.

## Size

unknown

## Dependencies

- None.

## Evidence

- (E-112) Details des Hauptordners
- (E-065) GitHub Desktop „Main worktree“
- (E-058) worktrunk Primary worktree
- (E-005) heutige Ansicht mit Lücken

## Linked opportunities

- O-03 in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to pasted-2026-12-14: splits — Teil des Redesigns.
