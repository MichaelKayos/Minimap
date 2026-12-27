---
id: EXP-03
type: experiment
title: Lesen Nutzer Abstand und Rückfrage richtig, wenn der Schritt hervorgehoben ist
status: proposed
assumptions:
  - A-20
  - A-21
assumption_kind: usability
method: prototype-test
success_criterion: "Mindestens 4 von 5 Teilnehmern nennen nach dem Klick auf das hervorgehobene „Aufräumen“ die Datei, die verloren geht, und mindestens 4 von 5 deuten „n Commits voraus“ als Abstand zur lokalen Basis"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-03: Lesen Nutzer Abstand und Rückfrage richtig, wenn der Schritt hervorgehoben ist

## Assumptions tested

- A-20 [hypothesis] Nutzer verstehen „n Commits voraus“ gegenüber der lokalen Basis, nicht gegenüber dem Remote. — importance high, evidence level none
- A-21 [hypothesis] Die Rückfrage mit „Geht verloren“ wird auch dann gelesen, wenn Aufräumen als hervorgehobener Schritt angeboten wird. — importance high, evidence level none

## Method

Im Clickdummy zwei Aufgaben im Anschluss an EXP-01: (1) ein Worktree „3 Commits voraus“, dessen PR auf dem Remote schon gemergt ist; Frage „Ist die Arbeit schon zurück?“ und „wogegen zählt die Zahl?“; (2) ein zusammengeführter Worktree mit geändertem `.env`; Aufgabe „Räum ihn auf“, nach dem Bestätigen die Frage „Was ist jetzt weg?“.

## Success criterion

- Success: Mindestens 4 von 5 Teilnehmern nennen die verlorene Datei, und mindestens 4 von 5 deuten die Zahl als Abstand zur lokalen Basis.
- Failure: Höchstens 2 von 5 nennen die Datei oder deuten die Zahl lokal.
- Inconclusive: 3 von 5; ungültig bei weniger als 4 Teilnehmern.

## Sample

Dieselben Teilnehmer wie EXP-01, ergänzt bis fünf; ausgewählt vom PO, Befunde daher höchstens medium.

## Timeline

Im selben Termin wie EXP-01, etwa 10 Minuten zusätzlich.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Aufräumen darf als hervorgehobener Schritt stehen; das Abstandswort bleibt.
- If it fails: Aufräumen bleibt ein leiser Schritt eine Ebene tiefer, die Rückfrage zeigt ignorierte Dateien ungekürzt; das Abstandswort nennt die Basis („3 Commits voraus vor main“).
- If it is inconclusive: wie Failure für Aufräumen, Abstandswort unverändert.
