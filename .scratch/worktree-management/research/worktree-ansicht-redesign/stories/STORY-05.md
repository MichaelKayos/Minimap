---
id: STORY-05
type: story-proposal
title: "Zustandswort und Abstand zur Basis vollständig und einheitlich nennen"
status: proposal
priority: must
size: unknown
opportunities:
  - O-01
evidence:
  - E-107
  - E-106
  - E-006
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on: []
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-05: Zustandswort und Abstand zur Basis vollständig und einheitlich nennen

## User story

Als Entwickler möchte ich, dass ein Worktree mit Commits und einer offenen Datei beides im Zustand nennt und der Abstand zur Basis überall gleich heißt, damit ich nicht falsch urteile. [observation] (E-107, E-106)

## Context

„offene Änderungen“ verdeckt „n Commits voraus“ (F-029); „Basis n neuer“ im Reiter gegen „n Commits zurück“ in der Ansicht (F-030). Korrektur, unabhängig von der Rangfolge. [observation] (E-107, E-006)

## Acceptance criteria

1. Given ein Worktree mit 5 Commits voraus und einer nicht committeten Datei, when ich Reiter und Ansicht lese, then nennen beide die Commits voraus und die offenen Änderungen.
2. Given die Basis ist 2 Commits weiter, when ich Reiter und Ansicht lese, then heißt der Abstand an beiden Stellen gleich.

## Non-functional criteria

- Given beide Sprachen, when die Wörter gesetzt werden, then stammen sie aus dem Katalog unter src/shared/i18n/; from F-050 (E-084).

## Priority

must — ein falsches Wort führt zu einem falschen Urteil.

## Size

unknown

## Dependencies

- None.

## Evidence

- (E-107) Rangfolge der Zustände
- (E-106) Zustandstext für Reiter und Kopf
- (E-006) Faktenzeile „n Commits zurück“

## Linked opportunities

- O-01 in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to pasted-2026-12-14: splits — Teil des Redesigns.
