---
id: EXP-03
type: experiment
title: "Wie oft eine wartende Session oder ein Ticket zu spät entdeckt wird"
status: proposed
assumptions:
  - A-05
assumption_kind: desirability
method: data-analysis
success_criterion: "In zwei Arbeitswochen notiert der Produktverantwortliche mindestens 5 Fälle, in denen eine Session oder ein Ticket zur Prüfung länger als eine Arbeitsunterbrechung wartete, davon mindestens 2 in einem anderen Ordner als dem gerade offenen"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-03: Wie oft eine wartende Session oder ein Ticket zu spät entdeckt wird

## Assumptions tested

- A-05 [hypothesis] Eine Übersicht über alle Ordner auf der Startseite ist gewollt, weil Agenten in mehreren Ordnern zugleich laufen. — importance medium, evidence level some

## Method

Tagebuch über zwei Wochen: je Fall Uhrzeit, Ordner, was wartete, wie lange, wie entdeckt. Trennt die zwei Erklärungen aus dem Widerspruch F-001 gegen F-024.

## Success criterion

- Success: In zwei Arbeitswochen notiert der Produktverantwortliche mindestens 5 Fälle, in denen eine Session oder ein Ticket zur Prüfung länger als eine Arbeitsunterbrechung wartete, davon mindestens 2 in einem anderen Ordner als dem gerade offenen.
- Failure: Weniger als 2 Fälle oder keiner in einem anderen Ordner.
- Inconclusive: 2 bis 4 Fälle, oder das Tagebuch wurde an mehr als 3 Tagen nicht geführt.

## Sample

Eine Person (Produktverantwortlicher), selbst gewählt; Ergebnis bleibt isolated, bis weitere Personen mitschreiben.

## Timeline

Zwei Wochen, ab sofort.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Startseite bekommt je Ordner „Zur Prüfung“ und „braucht dich“.
- If it fails: Startseite bleibt wie sie ist.
- If it is inconclusive: Mit zweiter Person wiederholen.
