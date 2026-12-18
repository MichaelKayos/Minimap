---
id: EXP-07
type: experiment
title: Taugen Schrittzählung und das Urteil des Produktverantwortlichen als Ersatz für Nutzertests?
status: proposed
assumptions:
  - A-24
  - A-28
assumption_kind: viability
method: data-analysis
success_criterion: Die Rangfolge der drei Leisten nach Schritten je Referenzaufgabe aus dem Messskript und die vorab notierte Rangfolge des Produktverantwortlichen stimmen bei mindestens 6 von 8 Aufgaben mit der Rangfolge nach direkten Erfolgen in EXP-03 überein
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence:
  - E-206
  - E-209
  - E-215
  - E-205
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-07: Taugen Schrittzählung und das Urteil des Produktverantwortlichen als Ersatz für Nutzertests?

## Assumptions tested

- A-24 [hypothesis] Die Wirkung der Seitenleiste lässt sich ohne Telemetrie über Schrittzählung und kleine Prototypentests hinreichend belegen — importance high, evidence level some
- A-28 [hypothesis] Das Urteil des Produktverantwortlichen, der zugleich einziger Nutzer, Auftraggeber und Prüfer ist, sagt das Ergebnis von Teilnehmenden außerhalb des Projekts hinreichend voraus — importance high, evidence level none

## Method

Vergleich dreier Rangfolgen je Referenzaufgabe aus EXP-03 (heutige Leiste, Variante A, Variante B): (1) minimale Schritte aus dem Messskript (STORY-02, nach dem Vorbild `tests/e2e/messen/`, F-115, F-140), am Klick-Dummy gezählt; (2) die Erwartung des Produktverantwortlichen, vor der ersten Sitzung von EXP-03 schriftlich festgehalten; (3) direkte Erfolge in EXP-03. Ausgewertet wird je Aufgabe, ob (1) und (2) dieselbe beste Leiste nennen wie (3).

## Success criterion

- Success: (1) und (2) nennen bei mindestens 6 von 8 Aufgaben dieselbe beste Leiste wie (3).
- Failure: (1) oder (2) weicht bei mindestens 4 von 8 Aufgaben von (3) ab.
- Inconclusive: 5 Übereinstimmungen; oder EXP-03 lief mit weniger als 4 Teilnehmenden außerhalb des Projekts.

## Sample

Die Daten aus EXP-03 und dem Messskript; keine eigene Stichprobe. Die Erwartung des Produktverantwortlichen muss vor EXP-03 vorliegen, sonst ist das Experiment ungültig.

## Timeline

Nach EXP-03; Auswertung ein Tag.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Spätere Iterationen der Seitenleiste dürfen sich auf Schrittzählung und das Urteil des Produktverantwortlichen stützen, mit Konfidenz höchstens medium.
- If it fails: Jede weitere Änderung der Informationsarchitektur braucht Teilnehmende außerhalb des Projekts; Messwerte allein tragen keine Entscheidung.
- If it is inconclusive: Wiederholung mit der nächsten Testrunde.
