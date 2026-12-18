---
id: EXP-07
type: experiment
title: "Dashboard als erste Ansicht einbauen, ohne Raster, Zurück/Vor und Workspace zu brechen"
status: proposed
assumptions:
  - A-11
assumption_kind: feasibility
method: spike
success_criterion: "In einem Spike-Branch startet das Umgebungsfenster mit dem Dashboard, „Alle Sessions“ öffnet das Raster als eigene Ansicht, Zurück/Vor und Cmd/Ctrl+Shift+G funktionieren, die gemerkte Anordnung bleibt geparkt, und höchstens 10 der 25 Fake-E2E-Dateien mit Raster-Bezug brauchen Änderungen"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-07: Dashboard als erste Ansicht einbauen, ohne Raster, Zurück/Vor und Workspace zu brechen

## Assumptions tested

- A-11 [hypothesis] Das Dashboard kann die erste Ansicht werden, ohne Raster, Zurück/Vor und Workspace-Wiederherstellung zu brechen. — importance high, evidence level none

## Method

Zeitbox 1 Tag: `stores/view.ts` mit neuer Ausgangsansicht, Reducer in `frame/main-view.ts`, Rückweg „← Raster“ umbenennen, Fake-E2E laufen lassen (F-029, F-043).

## Success criterion

- Success: In einem Spike-Branch startet das Umgebungsfenster mit dem Dashboard, „Alle Sessions“ öffnet das Raster als eigene Ansicht, Zurück/Vor und Cmd/Ctrl+Shift+G funktionieren, die gemerkte Anordnung bleibt geparkt, und höchstens 10 der 25 Fake-E2E-Dateien mit Raster-Bezug brauchen Änderungen.
- Failure: Zurück/Vor oder Workspace-Wiederherstellung brechen, oder mehr als 10 E2E-Dateien müssen geändert werden.
- Inconclusive: Spike nicht in der Zeitbox fertig.

## Sample

Codebasis am Commit 1686c0eb.

## Timeline

1 Tag, nach dem Clickdummy.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Ticket „Dashboard als erste Ansicht“ mit der gemessenen Größe.
- If it fails: Dashboard erst als Seite neben dem Raster, erste Ansicht später.
- If it is inconclusive: Spike verlängern.
