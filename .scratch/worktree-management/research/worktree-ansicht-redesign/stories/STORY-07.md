---
id: STORY-07
type: story-proposal
title: "Laufende Sessions eines Worktrees als kompakte Zeilen statt Kachelraster"
status: proposal
priority: later
size: unknown
opportunities:
  - O-04
evidence:
  - E-102
  - E-094
  - E-045
iteration: ITER-01
requires_po_review: true
relation: splits
depends_on:
  - STORY-02
tags: []
---

> Proposal — requires product-owner review. Not an approved requirement.

# STORY-07: Laufende Sessions eines Worktrees als kompakte Zeilen statt Kachelraster

## User story

Als Entwickler, der einen Worktree beurteilt, möchte ich seine Sessions als kompakte Zeilen mit Statuswort sehen statt als Kacheln, damit Stand und Schritt Platz haben. [hypothesis] (E-102)

## Context

Kein Vorbild (F-022, F-087); Terminals hängen an Kachel-Slots (F-064). Nur wenn EXP-01 die Variante mit Zeilen bevorzugt und EXP-04 gelingt. [inference] (E-094, E-045)

## Acceptance criteria

1. Given ein Worktree mit zwei laufenden Sessions, when ich seine Ansicht öffne, then stehen sie als Zeilen mit Statuswort, dringendste zuerst, und „Neue Session hier“ als zweitrangige Aktion.
2. Given ich öffne eine Session aus einer Zeile, when ihr Terminal erscheint, then hängt es nicht neu an und behält seine Größe.

## Non-functional criteria

- Given zehn Wechsel zwischen Raster und Ansicht mit laufender Ausgabe, when gewechselt wird, then fehlt keine Ausgabe; from F-068 (E-094).

## Priority

later — hängt an EXP-01 und EXP-04.

## Size

unknown — mit Lösen vom Raster eher xl (F-065).

## Dependencies

- STORY-02
- Spike EXP-04

## Evidence

- (E-102) Raster als Hauptfläche heute
- (E-094) Terminals im Parkplatz, Teleport ans Ziel
- (E-045) Vorbild Conductor sessionzentriert

## Linked opportunities

- O-04 in [opportunity-tree.md](../opportunity-tree.md)

## Relation

Relation to pasted-2026-12-14: splits — Teil des Redesigns.
