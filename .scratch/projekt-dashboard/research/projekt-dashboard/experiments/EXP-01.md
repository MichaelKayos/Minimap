---
id: EXP-01
type: experiment
title: "Rückkehrfragen mit dem Dashboard schneller und richtiger beantworten"
status: proposed
assumptions:
  - A-01
  - A-02
  - A-13
  - A-15
assumption_kind: desirability
method: prototype-test
success_criterion: "Mindestens 4 von 5 Teilnehmenden beantworten mit dem Dashboard-Clickdummy die drei Rückkehrfragen (was braucht dich, was ist seit gestern fertig, welche Tickets warten auf Prüfung) in höchstens 60 Sekunden vollständig richtig und nennen ungefragt mindestens einen Block, den sie im Alltag nutzen würden"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-01: Rückkehrfragen mit dem Dashboard schneller und richtiger beantworten

## Assumptions tested

- A-01 [hypothesis] Wer zurückkommt, setzt den Stand heute aus mehreren Ansichten zusammen. — importance high, evidence level some
- A-02 [hypothesis] Der Mehrwert liegt bei Rückkehr-Orientierung und Tickets zur Prüfung, nicht bei „wer braucht mich“ für Sessions. — importance high, evidence level some
- A-13 [hypothesis] Tickets in der Prüfspalte außerhalb des Boards zu sehen, spart Zeit. — importance high, evidence level some
- A-15 [hypothesis] Ein Gesehen-seit-Zustand je Session ist der kleinste Baustein für die Rückkehr. — importance medium, evidence level some

## Method

Aufgabentest mit dem Clickdummy unter `.scratch/projekt-dashboard/prototype/`, je Person 20 Minuten. Vorbereitet ist ein fiktiver Ordner mit 9 Sessions, 6 Features, 4 Tickets in der Prüfspalte und einem gespeicherten letzten Besuch. Erst die Aufgaben T2 und T3 im heutigen Stand (Screenshots von Raster, Board und Inbox), dann im Dashboard; Reihenfolge je Person wechseln. Gemessen: Zeit, Richtigkeit, Kommentar zum Nutzen (F-052, F-062).

## Success criterion

- Success: Mindestens 4 von 5 Teilnehmenden beantworten mit dem Dashboard-Clickdummy die drei Rückkehrfragen (was braucht dich, was ist seit gestern fertig, welche Tickets warten auf Prüfung) in höchstens 60 Sekunden vollständig richtig und nennen ungefragt mindestens einen Block, den sie im Alltag nutzen würden.
- Failure: Höchstens 2 von 5 beantworten die Fragen richtig, oder keine Person nennt einen Block, den sie nutzen würde.
- Inconclusive: 3 von 5, weniger als 4 gehaltene Sitzungen oder ein Clickdummy, der die Aufgaben nicht abbildet.

## Sample

Der Produktverantwortliche und bis zu 4 Entwickler, die Claude Code mit mehreren Sessions nutzen, vom Produktverantwortlichen ausgewählt; das deckelt die Befunde auf medium. Anheben würde eine Wiederholung mit Personen außerhalb des Teams.

## Timeline

Nach dem Clickdummy, etwa eine Woche.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: A-01 und A-02 gelten als gestützt; die erste Scheibe aus dem Scope wird zu Tickets.
- If it fails: Reshape zur schmalen Rückkehrleiste über dem Raster (F-060) oder park.
- If it is inconclusive: Mit größerer Stichprobe wiederholen, Scope bleibt offen.
