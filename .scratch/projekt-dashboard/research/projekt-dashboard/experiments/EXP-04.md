---
id: EXP-04
type: experiment
title: "Board-Stand für geschlossene Ordner auf der Startseite lesen"
status: proposed
assumptions:
  - A-07
assumption_kind: feasibility
method: spike
success_criterion: "Für 10 Ordner mit je 400 bis 800 Tickets bleiben die Aufrufe am Datei-Port linear in Ordnern mal Tickets, ein zweites Lesen ohne Änderung kostet nur `list`, und die Startseite zeigt die Zahlen ohne Wächter beim Erscheinen und beim Fokus"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-04: Board-Stand für geschlossene Ordner auf der Startseite lesen

## Assumptions tested

- A-07 [hypothesis] Die Startseite kann Board-Daten je Ordner zu vertretbaren Kosten bekommen. — importance medium, evidence level none

## Method

Zeitbox 0,5 Tag: `readWorkflow` mit dem Zähler aus `read-performance.test.ts` gegen 10 vorbereitete Ordner laufen lassen (Vorschlag der Machbarkeit, F-041).

## Success criterion

- Success: Für 10 Ordner mit je 400 bis 800 Tickets bleiben die Aufrufe am Datei-Port linear in Ordnern mal Tickets, ein zweites Lesen ohne Änderung kostet nur `list`, und die Startseite zeigt die Zahlen ohne Wächter beim Erscheinen und beim Fokus.
- Failure: Aufrufe wachsen überlinear oder ein zweites Lesen liest alle Tickets neu.
- Inconclusive: Spike nicht in der Zeitbox fertig.

## Sample

Synthetische Ordner, von der Machbarkeit vorgeschlagen.

## Timeline

0,5 Tag, nach dem Clickdummy.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Startseite zeigt je Ordner „Zur Prüfung“ aus dem Board.
- If it fails: Startseite zeigt nur Session-Zahlen; Board-Stand bleibt im Ordner.
- If it is inconclusive: Gedächtnis vergrößern und wiederholen.
