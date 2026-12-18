---
id: EXP-02
type: experiment
title: Wofür nutzen Minimap-Nutzer die linke Seitenleiste im Alltag, und was brauchen sie gleichzeitig?
status: proposed
assumptions:
  - A-02
  - A-13
  - A-14
  - A-27
assumption_kind: desirability
method: other
success_criterion: Bei mindestens 2 von 3 Teilnehmenden machen Session wechseln und Reagieren auf „braucht dich“ zusammen mindestens die Hälfte der protokollierten Anlässe der Seitenleiste über fünf Arbeitstage aus
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence:
  - E-164
  - E-156
  - E-151
  - E-206
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-02: Wofür nutzen Minimap-Nutzer die linke Seitenleiste im Alltag, und was brauchen sie gleichzeitig?

## Assumptions tested

- A-14 [hypothesis] Die häufigsten Aufgaben in der Seitenleiste sind Session wechseln und auf „braucht dich“ reagieren, nicht Dateien öffnen — importance high, evidence level none
- A-02 [hypothesis] Reiter verbergen Inhalte, die Nutzer gleichzeitig brauchen (Sessions und Dateien) — importance high, evidence level none
- A-27 [hypothesis] Reiter verbergen den Statusüberblick, den Nutzer auch bei offenem Dateibaum brauchen — importance high, evidence level some
- A-13 [hypothesis] Die Session-Liste ist für Minimap-Nutzer der primäre Ort links, Dateien sind Kontext — importance high, evidence level some

## Method

Selbstprotokoll (Tagebuchstudie) über fünf Arbeitstage, ohne Telemetrie (F-139): Jede Nutzung der linken Seitenleiste wird in einer vorgegebenen Markdown-Tabelle mit einer Zeile festgehalten: Uhrzeit, Anlass (Session wechseln, auf „braucht dich“ reagieren, Datei öffnen, Ort im Hauptbereich öffnen, anlegen, organisieren), offener Reiter vorher, Reiterwechsel nötig ja/nein, „hätte ich gleichzeitig etwas aus einem anderen Reiter gebraucht?“ ja/nein und was. Am Ende ein Gespräch von 15 Minuten über auffällige Einträge. Methode `other`, weil keine Methode der Liste ein Selbstprotokoll ist.

Lesart je Annahme: A-14 nach dem Erfolgskriterium; A-13 gilt als gestützt, wenn Anlässe im Session-Baum die Anlässe im Dateibaum bei mindestens 2 von 3 übersteigen; A-02, wenn mindestens 10 % der Einträge „Sessions und Dateien gleichzeitig gebraucht“ melden; A-27, wenn mindestens ein Eintrag je Teilnehmendem ein übersehenes „braucht dich“ bei offenem Dateibaum oder Worktrees-Reiter meldet.

## Success criterion

- Success: Bei mindestens 2 von 3 Teilnehmenden machen Session wechseln und Reagieren auf „braucht dich“ zusammen mindestens die Hälfte der protokollierten Anlässe aus.
- Failure: Bei mindestens 2 von 3 ist „Datei öffnen“ der häufigste einzelne Anlass.
- Inconclusive: alle anderen Verteilungen; oder weniger als 20 Einträge bei einem Teilnehmenden; oder weniger als 3 Teilnehmende.

Schwellen ohne Quelle, Vorschlag dieser Recherche; der Produktverantwortliche legt sie vor dem Start fest.

## Sample

3 Teilnehmende: der Produktverantwortliche und mindestens 2 Personen außerhalb des Projekts (über EXP-06), die Minimap dafür in ihrer echten Arbeit einsetzen: ein Tag Einrichtung, dann die fünf protokollierten Arbeitstage. Außer dem Besitzer gibt es keine Minimap-Nutzer (E-205); das Protokoll zeigt darum die erste Woche mit Minimap, nicht eingeübten Gebrauch. Das Protokoll des Produktverantwortlichen wird getrennt ausgewiesen und zählt nicht allein (A-28). Selbstauskunft und ein stakeholder-rekrutierter Kreis kappen das Ergebnis auf medium; eine Wiederholung mit anders gewonnenen Teilnehmenden hebt die Kappung.

## Timeline

Eine Arbeitswoche plus ein Tag Auswertung; kann parallel zum Bau des Klick-Dummys laufen. Aufwand: unknown.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Sessions und „braucht dich“ gehören an die immer sichtbare Stelle; Dateien bleiben Inhalt eines Orts (Varianten A und B der Informationsarchitektur).
- If it fails: Dateien gehören gleichrangig nach oben; die Variante „braucht dich zuerst“ fällt weg, der Explorer bleibt Vorgabe beim ersten Öffnen eines Ordners.
- If it is inconclusive: Die Varianten werden ohne Gewichtung der Anlässe in EXP-03 verglichen; Wiederholung mit längerem Zeitraum.
