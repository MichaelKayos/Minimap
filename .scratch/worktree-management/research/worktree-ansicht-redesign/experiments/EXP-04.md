---
id: EXP-04
type: experiment
title: Überstehen Terminals den Wechsel zwischen Raster und eigener Worktree-Darstellung
status: proposed
assumptions:
  - A-15
assumption_kind: feasibility
method: spike
success_criterion: "In einem Spike von höchstens einem halben Tag wechselt eine Session zehnmal zwischen Raster und Worktree-Darstellung, ohne dass ihr Terminal neu anhängt, seine Größe verliert oder Ausgabe fehlt"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-04: Überstehen Terminals den Wechsel zwischen Raster und eigener Worktree-Darstellung

## Assumptions tested

- A-15 [hypothesis] Die neue Ansicht bleibt ein Modus von `SessionOverview`; nur so kommt der Umbau ohne Eingriff in die Terminal-Slots aus. — importance high, evidence level some

## Method

Nur nötig, wenn EXP-01 die Variante B (Sessions als Zeilen oder eigene Seite) bevorzugt. Spike in einem Wegwerf-Branch: `EnvironmentTerminals.targetOf` gibt einer Worktree-Darstellung Vorrang vor der Kachel derselben Session; zehn Wechsel je Richtung mit laufender Ausgabe, gemessen werden Anhängen, Größe und Ausgabe.

## Success criterion

- Success: Zehn Wechsel ohne neues Anhängen, ohne Größenverlust, ohne fehlende Ausgabe, in höchstens einem halben Tag gebaut.
- Failure: Neues Anhängen oder Größenverlust bei mindestens einem Wechsel, oder der Spike braucht mehr als einen Tag.
- Inconclusive: Nur selten auftretende Fehler, die sich nicht reproduzieren lassen.

## Sample

Eine Umgebung mit drei laufenden Sessions in zwei Worktrees auf Windows x64; macOS als Wiederholung, falls verfügbar.

## Timeline

Halber Tag, nach EXP-01.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Sessions als Zeilen oder eine eigene Seite sind machbar; STORY-07 wird baubar.
- If it fails: Die Ansicht bleibt ein Modus des Rasters; Sessions bleiben Kacheln unter dem Stand-Block.
- If it is inconclusive: wie Failure.
