---
id: EXP-08
type: experiment
title: "Wie oft der angezeigte Status vom wirklichen Zustand abweicht"
status: proposed
assumptions:
  - A-14
assumption_kind: ethical
method: data-analysis
success_criterion: "Bei 40 Stichproben über zwei Wochen (Status im Raster gegen den Zustand der Session im Terminal) stimmt der Status in mindestens 38 Fällen, und kein Fall zeigt „nichts braucht dich“, während eine Session auf Eingabe wartet"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-08: Wie oft der angezeigte Status vom wirklichen Zustand abweicht

## Assumptions tested

- A-14 [hypothesis] Der Status der vier Wörter ist verlässlich genug, dass ein „nichts braucht dich“ auf oberster Ebene nicht falsch beruhigt. — importance high, evidence level some

## Method

Der Produktverantwortliche notiert zweimal täglich je vier Sessions: angezeigter Status im Raster, Zustand im Terminal, Alter der Angabe. Gesondert gezählt: mit `claude stop` gestoppte Sessions, `failed`, wartende Fälle (F-053, F-071).

## Success criterion

- Success: Bei 40 Stichproben über zwei Wochen stimmt der Status in mindestens 38 Fällen, und kein Fall zeigt „nichts braucht dich“, während eine Session auf Eingabe wartet.
- Failure: Mehr als 2 Abweichungen oder mindestens ein falsches „nichts braucht dich“.
- Inconclusive: Weniger als 30 Stichproben.

## Sample

Sessions des Produktverantwortlichen, selbst gewählt; Ergebnis bleibt isolated.

## Timeline

Zwei Wochen, parallel zu EXP-03.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Das Dashboard darf „nichts braucht dich“ zeigen, mit Alter der Angabe.
- If it fails: Das Dashboard zeigt „Status unbekannt“ statt Entwarnung und nennt das Alter; Ticket zur Statuserkennung vor dem Dashboard.
- If it is inconclusive: Stichprobe verlängern.
