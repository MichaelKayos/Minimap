---
id: EXP-06
type: experiment
title: Lassen sich Teilnehmende außerhalb des Projekts für Tests der Seitenleiste gewinnen?
status: proposed
assumptions:
  - A-25
assumption_kind: feasibility
method: other
success_criterion: Innerhalb von zwei Wochen sagen mindestens 5 Personen außerhalb des Projekts, die mit mindestens 3 parallelen Claude-Code-Sessions arbeiten, eine Sitzung von 45 Minuten zu, davon mindestens 2, die nicht aus dem persönlichen Umfeld des Produktverantwortlichen kommen
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence:
  - E-205
  - E-210
  - E-211
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-06: Lassen sich Teilnehmende außerhalb des Projekts für Tests der Seitenleiste gewinnen?

## Assumptions tested

- A-25 [hypothesis] Für Tests der Seitenleiste lassen sich Teilnehmende außerhalb des Eigentümers gewinnen — importance high, evidence level none

## Method

Gewinnungsversuch über zwei Wochen (Methode `other`): ein kurzer Aufruf mit Bildschirmfoto des heutigen Stands in Kanälen, in denen Claude-Code-Nutzer sind (GitHub-Diskussion des Repositorys, eigenes Netzwerk, eine Entwickler-Community), mit Filterfragen (Zahl paralleler Sessions, Worktrees, Betriebssystem). Gezählt werden Zusagen mit Termin und ihre Herkunft. Keine Vergütung ohne Entscheidung des Produktverantwortlichen.

## Success criterion

- Success: Mindestens 5 Zusagen mit Termin innerhalb von zwei Wochen, davon mindestens 2 nicht aus dem persönlichen Umfeld des Produktverantwortlichen.
- Failure: Weniger als 3 Zusagen nach zwei Wochen.
- Inconclusive: 3 oder 4 Zusagen; oder 5 Zusagen, alle aus dem persönlichen Umfeld.

## Sample

Wer auf den Aufruf antwortet; Herkunft je Zusage wird festgehalten, weil sie die Kappung der Folgeexperimente bestimmt.

## Timeline

Zwei Wochen, Start sofort, parallel zum Bau des Klick-Dummys.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: EXP-01, EXP-03 und EXP-04 können laufen.
- If it fails: Nutzertests sind nicht machbar; die Entscheidung stützt sich nur auf Schrittzählung (EXP-07) und Heuristik, Konfidenz höchstens low, und die Empfehlung geht nach zwei Iterationen ohne Entscheidung auf `park` (Entscheidungsregel Zeile 5).
- If it is inconclusive: Tests mit 3 bis 4 Teilnehmenden laufen, als Pilot gekennzeichnet.
