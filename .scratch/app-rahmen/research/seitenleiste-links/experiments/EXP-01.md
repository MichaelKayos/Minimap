---
id: EXP-01
type: experiment
title: Erleben Minimap-Nutzer mit vielen Sessions Orientierungsverlust in der linken Seitenleiste, und woran liegt er?
status: proposed
assumptions:
  - A-01
  - A-03
  - A-10
  - A-11
assumption_kind: desirability
method: interview
success_criterion: Mindestens 3 von 5 befragten Entwicklern außerhalb des Projekts mit mindestens 3 parallelen Sessions oder 2 Worktrees in den letzten zwei Wochen schildern ohne Anstoß einen konkreten Fall aus diesen zwei Wochen, in dem sie in der Seitenleiste ihres Agenten-Werkzeugs (Minimap oder vergleichbar) innerhalb eines einzelnen Projektordners einen Ort, eine Session oder einen Hinweis suchen mussten oder übersahen
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence:
  - E-004
  - E-016
  - E-022
  - E-025
  - E-205
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-01: Erleben Minimap-Nutzer mit vielen Sessions Orientierungsverlust in der linken Seitenleiste, und woran liegt er?

## Assumptions tested

- A-01 [hypothesis] Nutzer verlieren Orientierung oder Zeit, weil Seitenwechsel des Hauptbereichs und Objektbäume im selben Reiter stehen — importance high, evidence level none
- A-03 [hypothesis] Die Leiste wird bei vielen Sessions, Features oder Worktrees unübersichtlich — importance high, evidence level none
- A-10 [hypothesis] Das Problem langer Listen entsteht vor allem durch Sortierung und Gruppierung, nicht durch die Reiter — importance high, evidence level some
- A-11 [hypothesis] Externe Klagen über Session-Listen mehrerer Repos übertragen sich auf Minimap mit einer Umgebung je Fenster — importance high, evidence level some

## Method

Halbstrukturierte Interviews von 30 Minuten, Fragen nach vergangenem Verhalten, nicht nach Wünschen (Methode nach discovery-methods §6). Ablauf: (1) Arbeitsalltag der letzten zwei Wochen mit Minimap, Zahl paralleler Sessions und Worktrees; (2) „Erzählen Sie vom letzten Mal, als Sie in der linken Seitenleiste etwas gesucht haben“ ohne die Reiter zu nennen; (3) für jeden geschilderten Fall: Was haben Sie gesucht, wo stand es, was haben Sie getan, wie lange hat es gedauert; (4) erst am Ende Rückfrage zu Reitern, Sortierung und alten Einträgen. Jeder Fall wird einer Ursache zugeordnet: Reiter oder Ort (A-01), Menge der Einträge (A-03), Sortierung oder alte Einträge (A-10). Ob Fälle über mehrere Ordner oder in einem Ordner entstanden, entscheidet A-11.

Lesart je Annahme: A-01 gilt als gestützt, wenn das Erfolgskriterium erfüllt ist und mindestens zwei der geschilderten Fälle dem Reiter oder Ort zugeordnet sind; A-10, wenn die Mehrheit der Fälle der Sortierung oder alten Einträgen zugeordnet ist; A-03, wenn mindestens zwei Fälle mit der Menge der Einträge begründet werden; A-11, wenn mindestens zwei Fälle in einem einzelnen Ordner spielen.

## Success criterion

- Success: Mindestens 3 von 5 Befragten schildern ohne Anstoß einen konkreten Fall aus den letzten zwei Wochen, in dem sie in der Seitenleiste ihres Agenten-Werkzeugs (Minimap oder vergleichbar) innerhalb eines einzelnen Projektordners einen Ort, eine Session oder einen Hinweis suchen mussten oder übersahen.
- Failure: Höchstens 1 von 5 schildert einen solchen Fall.
- Inconclusive: 2 von 5; oder weniger als 4 Interviews gehalten; oder Befragte haben in den zwei Wochen weniger als 3 parallele Sessions geführt.

Die Schwellen sind ein Vorschlag dieser Recherche ohne Quelle; der Produktverantwortliche bestätigt oder ändert sie vor dem ersten Interview und ändert sie danach nicht mehr.

## Sample

5 Entwickler außerhalb des Projekts, die Minimap oder ein vergleichbares Werkzeug mit mindestens 3 parallelen Claude-Code-Sessions nutzen. Gewonnen über EXP-06. Rekrutiert der Produktverantwortliche selbst, ist das Ergebnis nach evidence-policy §3 auf medium gekappt; eine zweite Runde mit anders gewonnenen Teilnehmenden hebt die Kappung. Es gibt außer dem Besitzer keine bekannten Nutzer (E-205); Weil es keine weiteren Minimap-Nutzer gibt, werden vor allem Nutzer vergleichbarer Werkzeuge befragt: Das Experiment entscheidet, ob das Problem in einem einzelnen Projektordner auftritt (Übertragung, A-11), nicht, wie häufig es unter Minimap-Nutzern ist.

## Timeline

Nach EXP-06; fünf Interviews in etwa einer Woche, Auswertung zwei Tage. Aufwand ohne Beleg: unknown.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Problembeleg „some“ für Minimap-Nutzer, Häufigkeit occasional; zusammen mit EXP-03 Grundlage für `go` oder `reshape` des ersten Schnitts. Liegt die Mehrheit der Fälle bei Sortierung (A-10), verschiebt sich der erste Schnitt zu Sortieren und Filtern im Session-Baum.
- If it fails: Das Problem ist für Minimap-Nutzer nicht belegt; Empfehlung `park` mit Wiedervorlage bei Nutzerbeschwerden, nur die Regel für neue Bereiche (O-04) bleibt sinnvoll.
- If it is inconclusive: Zweite Runde mit drei weiteren Teilnehmenden; ohne sie bleibt `research-more`.
