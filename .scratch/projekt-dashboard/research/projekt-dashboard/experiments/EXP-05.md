---
id: EXP-05
type: experiment
title: "Änderungen seit dem letzten Besuch aus einem gespeicherten Abbild berechnen"
status: proposed
assumptions:
  - A-09
assumption_kind: feasibility
method: spike
success_criterion: "Ein gespeichertes Abbild je Ordner (Sessions mit Status, Worktrees mit Zustand, Tickets mit Pfad, Spalte und Hash) liefert in einem Testlauf alle vorbereiteten Änderungen (beendete Sessions, neue und zusammengeführte Worktrees, Spaltenwechsel) ohne Fehlmeldung, als reine Funktion in `src/shared` mit Zeit als Parameter"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-05: Änderungen seit dem letzten Besuch aus einem gespeicherten Abbild berechnen

## Assumptions tested

- A-09 [hypothesis] Änderungen seit dem letzten Besuch lassen sich für Sessions, Worktrees und Ticketspalten aus Dateien und einem lokal gespeicherten Zeitpunkt verlässlich berechnen. — importance medium, evidence level some

## Method

Zeitbox 1 Tag: Abbild-Format, Vergleichsfunktion und Unit-Tests mit Fakes für Sessions, Worktrees und Board (F-040, F-044).

## Success criterion

- Success: Ein gespeichertes Abbild je Ordner (Sessions mit Status, Worktrees mit Zustand, Tickets mit Pfad, Spalte und Hash) liefert in einem Testlauf alle vorbereiteten Änderungen (beendete Sessions, neue und zusammengeführte Worktrees, Spaltenwechsel) ohne Fehlmeldung, als reine Funktion in `src/shared` mit Zeit als Parameter.
- Failure: Mindestens eine vorbereitete Änderung fehlt oder es entstehen Fehlmeldungen.
- Inconclusive: Spike nicht in der Zeitbox fertig.

## Sample

Vorbereitete Fälle aus den Fakes unter `tests/fakes/`.

## Timeline

1 Tag, nach dem Clickdummy.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Block „Seit deinem Besuch“ für Sessions, Worktrees und Ticketspalten.
- If it fails: Block zeigt nur Bestände ohne „seit“.
- If it is inconclusive: Wiederholen mit vollständigerem Abbild.
