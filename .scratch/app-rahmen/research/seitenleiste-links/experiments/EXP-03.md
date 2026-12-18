---
id: EXP-03
type: experiment
title: Finden Nutzer Orte und Objekte in einer Leiste mit festen Orten direkter als in der heutigen Reiterleiste?
status: proposed
assumptions:
  - A-04
assumption_kind: usability
method: prototype-test
success_criterion: Im Tree Test und im ersten Klick auf dem Klick-Dummy erreicht Variante A oder B bei mindestens 6 von 8 Referenzaufgaben, dass mindestens 4 von 5 Teilnehmenden direkt zum Ziel finden, und hat bei keiner Aufgabe weniger direkte Erfolge als die heutige Leiste
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence:
  - E-168
  - E-171
  - E-210
  - E-212
  - E-213
  - E-021
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-03: Finden Nutzer Orte und Objekte in einer Leiste mit festen Orten direkter als in der heutigen Reiterleiste?

## Assumptions tested

- A-04 [hypothesis] Eine Trennung in feste Orte und einen kontextabhängigen Inhaltsbereich ist für Nutzer leichter zu verstehen als Reiter mit gemischtem Inhalt — importance high, evidence level some

## Method

Zwei Teile in einer Sitzung von 45 Minuten, mit dem Klick-Dummy aus STORY-01 (drei Leisten: heutige Leiste, Variante A „Zwei Zonen“, Variante B „Orte oben, Inhalt folgt dem Ort“; Inhalte mit Stressdaten von 30 Sessions in 6 Features, 4 Worktrees, 2 laufenden Workflows):

1. Tree Test ohne Gestaltung (nur Beschriftungen und Ebenen), je Teilnehmendem alle drei Strukturen in wechselnder Reihenfolge, 8 Referenzaufgaben (F-115, F-116): „Öffne die Session, die dich braucht“, „Öffne Datei X, während Session Y offen bleibt“, „Wechsle zu Worktree Z“, „Öffne den laufenden Workflow-Lauf“, „Öffne das Feature Backlog“, „Lies die Inbox“, „Zeige alle Sessions“, „Öffne den Prototyp im Studio“. Gemessen: Erfolg und Direktheit (ohne Umweg) je Aufgabe.
2. Erster Klick im gestalteten Klick-Dummy für dieselben Aufgaben (F-117): Geht der erste Klick in die richtige Region der Seitenleiste?

Direkt heißt: erster Klick in der richtigen Region und Ziel ohne Rückschritt erreicht. Die Ergebnisse je Variante werden getrennt ausgewertet; Variante A und B werden nicht zu einem Wert gemittelt.

## Success criterion

- Success: Variante A oder B erreicht bei mindestens 6 von 8 Aufgaben, dass mindestens 4 von 5 Teilnehmenden direkt zum Ziel finden, und hat bei keiner Aufgabe weniger direkte Erfolge als die heutige Leiste.
- Failure: Keine der Varianten ist bei mehr als der Hälfte der Aufgaben besser als die heutige Leiste.
- Inconclusive: alles dazwischen; oder weniger als 4 Teilnehmende; oder ein Teilnehmender kennt den Klick-Dummy schon.

Die Schwellen haben keine Quelle; die Optimal-Workshop-Wiki nennt 50 Antworten je Aufgabe als Minimum für quantitative Aussagen (E-212), dieser Test ist qualitativ. Der Produktverantwortliche bestätigt die Schwellen vor der ersten Sitzung.

## Sample

5 Personen außerhalb des Projekts, Entwickler mit Claude-Code-Erfahrung (über EXP-06); bei getrennten Gruppen 3 bis 4 je Gruppe (E-211). Prototyp und stakeholder-rekrutierte Stichprobe kappen das Ergebnis auf medium (evidence-policy §3); eine zweite Runde mit anders gewonnenen Teilnehmenden hebt die Kappung. Der Produktverantwortliche nimmt nicht als Teilnehmender teil, er notiert vorher seine Erwartung je Aufgabe (EXP-07).

## Timeline

Nach STORY-01 und EXP-06; fünf Sitzungen in einer Woche. Aufwand: unknown.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: A-04 ist für die Variante mit dem besseren Ergebnis gestützt (some, criterion met); sie wird der erste Schnitt. Gewinnt Variante A, beginnt der Bau mit Schritt 1 aus F-125.
- If it fails: Die heutige Struktur bleibt; der Auftrag wird auf Benennung (F-076), Kürzel je Ort (F-065) und die Regel für neue Bereiche umgeformt (`reshape`).
- If it is inconclusive: Zweite Runde mit weiteren Teilnehmenden; die Empfehlung bleibt `research-more`.
