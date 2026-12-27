---
id: STORY-02
type: story-proposal
title: "Prüfinhalte vor das Raster und Werkzeuge eine Ebene tiefer stellen"
status: proposal
priority: must
size: unknown
opportunities:
  - O-01
  - O-02
evidence:
  - E-102
  - E-117
  - E-005
  - E-093
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on:
  - STORY-01
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-02: Prüfinhalte vor das Raster und Werkzeuge eine Ebene tiefer stellen

## User story

Als Entwickler, der die Arbeit eines Worktrees beurteilt, möchte ich Commits, geänderte Dateien und offene Änderungen direkt nach dem Stand sehen und Explorer, Terminal und „Pfad kopieren“ leise eine Ebene tiefer, damit das Wichtige oben steht. [hypothesis] (E-002)

## Context

Neun gleichrangige Blöcke, die Prüfinhalte unter dem Raster (F-028); gleich gewichtete Knopfreihe (F-031). Umstellung der Vorlage in `SessionOverview` ohne Eingriff in Terminal-Slots (F-063). [inference] (E-102, E-093)

## Acceptance criteria

1. Given ein Worktree mit Commits, when ich die Ansicht öffne, then folgen auf den Stand-Block „Commits“, „Geänderte Dateien“ und „Offene Änderungen“ (je mit Zahl, gekürzte Listen wie heute) und erst danach die Sessions.
2. Given die Ansicht, when ich die Werkzeuge suche, then stehen Explorer, Terminal und „Pfad kopieren“ gemeinsam an einer leisen Stelle, mit denselben Einträgen wie im Menü ⋯ des Reiters.
3. Given eine Session des Worktrees braucht mich, when ich die Ansicht öffne, then steht sie mit „braucht dich“ vor dem Lebenszyklus-Schritt.

## Non-functional criteria

- Given die Ansicht wechselt zwischen Worktrees, when Kacheln anderer Worktrees verborgen sind, then bleiben ihre Terminals gemountet; from F-056 (E-093).

## Priority

must — ohne neue Rangfolge bleibt die Unordnung.

## Size

unknown — Teil von l (F-065).

## Dependencies

- STORY-01

## Evidence

- (E-102) Kopf der Worktree-Ansicht heute
- (E-117) Progressive Disclosure
- (E-005) Listen unter dem Raster
- (E-093) Ansicht als Modus des Rasters

## Linked opportunities

- O-01 in [opportunity-tree.md](../opportunity-tree.md)
- O-02 in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to pasted-2026-12-14: splits — Teil des Redesigns.
