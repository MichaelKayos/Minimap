---
id: EXP-02
type: experiment
title: "Dashboard als erste Ansicht verlängert den Weg zur Arbeit nicht"
status: proposed
assumptions:
  - A-03
  - A-06
assumption_kind: usability
method: prototype-test
success_criterion: "In mindestens 4 von 5 Sitzungen brauchen die Aufgaben T1 (in die wartende Session springen) und T4 (letzte Anordnung fortsetzen) mit dem Dashboard höchstens so viele Klicks wie im heutigen Raster, und keine Person sucht eine Information im Dashboard, die nur Raster, Board oder Inbox zeigt"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-02: Dashboard als erste Ansicht verlängert den Weg zur Arbeit nicht

## Assumptions tested

- A-03 [hypothesis] Ein Dashboard als erste Ansicht verlangsamt den häufigsten Weg nicht. — importance high, evidence level none
- A-06 [hypothesis] Eine klare Teilung zwischen Dashboard, Raster, Board und Inbox ist möglich. — importance high, evidence level none

## Method

Dieselben Sitzungen wie EXP-01, eigene Aufgaben: T1, T4, T6 (nur Tastatur) und T7 (leerer Ordner ohne Git und `.scratch/`). Gezählt: Klicks, Tastendrücke, Zeit, Stellen, an denen die Person zwischen Dashboard und Raster zögert (F-048, F-052).

## Success criterion

- Success: In mindestens 4 von 5 Sitzungen brauchen die Aufgaben T1 (in die wartende Session springen) und T4 (letzte Anordnung fortsetzen) mit dem Dashboard höchstens so viele Klicks wie im heutigen Raster, und keine Person sucht eine Information im Dashboard, die nur Raster, Board oder Inbox zeigt.
- Failure: In 2 oder mehr Sitzungen braucht T1 oder T4 mehr Klicks als heute, oder Personen verwechseln Dashboard und Raster.
- Inconclusive: Ergebnis genau an der Grenze oder Sitzungen ohne Zählung.

## Sample

Wie EXP-01, gleiche Deckelung.

## Timeline

Zusammen mit EXP-01.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Dashboard bleibt erste Ansicht; Raster als eigene Ansicht in der Seitenleiste.
- If it fails: Erste Ansicht nur nach Abwesenheit (Variante C) oder wählbare erste Ansicht (F-019).
- If it is inconclusive: Wiederholen mit gebauter Seite hinter einer Einstellung.
