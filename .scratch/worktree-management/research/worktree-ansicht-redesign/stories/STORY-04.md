---
id: STORY-04
type: story-proposal
title: "Reiterzeile und Ansicht mit denselben Feldern in derselben Reihenfolge"
status: proposal
priority: should
size: unknown
opportunities:
  - O-01
  - O-04
evidence:
  - E-103
  - E-104
  - E-058
  - E-141
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on:
  - STORY-01
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-04: Reiterzeile und Ansicht mit denselben Feldern in derselben Reihenfolge

## User story

Als Entwickler, der zwischen Reiter und Ansicht wechselt, möchte ich in der Reiterzeile dieselben Angaben in derselben Reihenfolge wie im Stand-Block sehen, kürzer, damit ich den Worktree an beiden Stellen gleich lese. [signal] (E-058)

## Context

Reiter und Ansicht folgen heute zwei Ordnungen (F-037); Vorbilder zeigen in Zeile und Kopf dieselben Zellen (F-023). Der Reiter kann nur Felder der Worktree-Liste zeigen, keine Commit- oder Dateizahlen (F-062). Tastaturmodell: jeder Schritt der Zeile auch im Menü und im Namen der Zeile (F-076). [inference] (E-103, E-104, E-141)

## Acceptance criteria

1. Given ein Worktree mit Zustand und Schritt, when ich seine Reiterzeile lese, then stehen Zustandswort und Schritt in derselben Reihenfolge und mit denselben Wörtern wie im Stand-Block.
2. Given die Reiterzeile hat den Fokus, when ein Screenreader sie ansagt, then nennt ihr zugänglicher Name auch den Schritt oder sein Sperrwort.
3. Given ein Schritt in der Zeile, when ich Umschalt+F10 drücke, then steht derselbe Schritt im Menü.

## Non-functional criteria

- Given die Reiterzeile, when sie gezeichnet wird, then braucht sie keine Details aus Git, die nur für den gezeigten Worktree gelesen werden; from F-062 (E-090).

## Priority

should

## Size

unknown

## Dependencies

- STORY-01

## Evidence

- (E-103) Eintrag im Reiter heute
- (E-104) Aufbau des Reiters
- (E-058) worktrunk Statuszeile mit denselben Zellen
- (E-141) Zeile, zugänglicher Name, Knöpfe nur Maus

## Linked opportunities

- O-01 in [opportunity-tree.md](../opportunity-tree.md)
- O-04 in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to pasted-2026-12-14: splits — Teil des Redesigns.
