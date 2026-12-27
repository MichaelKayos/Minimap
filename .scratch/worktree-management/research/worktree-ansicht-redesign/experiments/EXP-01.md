---
id: EXP-01
type: experiment
title: Finden Nutzer am Clickdummy je Zustand Stand und nächsten Schritt
status: proposed
assumptions:
  - A-02
  - A-13
  - A-18
assumption_kind: usability
method: prototype-test
success_criterion: "Mindestens 3 von 4 Teilnehmern (davon mindestens 2 nicht der PO) nennen in mindestens 7 von 9 Zuständen Stand und nächsten Schritt oder Sperrgrund richtig, ohne Hilfe, je Zustand in höchstens 10 Sekunden"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-01: Finden Nutzer am Clickdummy je Zustand Stand und nächsten Schritt

## Assumptions tested

- A-02 [hypothesis] Die Unordnung entsteht, weil unabhängige Blöcke ohne Rangfolge gestapelt sind; eine Ordnung nach Zustand und nächstem Schritt behebt sie. — importance high, evidence level some
- A-13 [hypothesis] Eine Ansicht mit mehreren Sessions je Worktree lässt sich so ordnen, dass Prüfung und Schritt oben stehen. — importance high, evidence level none
- A-18 [hypothesis] Der Prüfmoment ist „Ticket in der Prüfspalte, keine Session läuft, Commits voraus“; ohne Wort für die Prüfspalte fehlt der wichtigste Auslöser. — importance high, evidence level some

## Method

Aufgabentest am Clickdummy unter `.scratch/worktree-management/prototype/` mit drei Varianten: heutige Ansicht (Baseline), Variante A (Rangfolge neu, Raster bleibt Hauptfläche unter dem Stand-Block), Variante B (Worktree als Hauptobjekt, Sessions als Zeilen). Je Teilnehmer neun Zustände in zufälliger Reihenfolge: sauber, offene Änderungen, n Commits voraus mit offenem Ticket, Ticket in Prüfung, Ticket erledigt, zusammengeführt, zusammengeführt (Squash), fehlt, nicht vorbereitet; dazu der Hauptordner. Aufgabe je Zustand: „Kannst du sagen, ob dieser Worktree zurück darf und was als Nächstes zu tun ist?“ Gemessen werden richtige Antwort, Zeit bis zur Antwort, Blickweg (Nachfrage „wo hast du das gelesen?“). Jede Variante sieht jeder Teilnehmer; die Reihenfolge der Varianten wechselt. Der Test trennt „findet man den Schritt“ (diese Messung) von „will man ihn oben“ (EXP-02).

## Success criterion

- Success: Mindestens 3 von 4 Teilnehmern (davon mindestens 2 nicht der PO) nennen mit Variante A oder B in mindestens 7 von 9 Zuständen Stand und nächsten Schritt oder Sperrgrund richtig, ohne Hilfe, je Zustand in höchstens 10 Sekunden, und mit der Baseline in weniger Zuständen.
- Failure: Mit beiden Varianten schaffen höchstens 2 Teilnehmer die 7 von 9 Zustände, oder die Baseline schneidet gleich gut ab.
- Inconclusive: Ergebnisse dazwischen; ungültig, wenn weniger als 3 Teilnehmer teilnehmen oder nur der PO und Mitglieder seines Teams.

## Sample

Der PO und mindestens zwei, besser drei Entwickler, die mit Claude Code in Worktrees arbeiten und den Clickdummy nicht mitgestaltet haben; ausgewählt vom PO. Ein vom Stakeholder ausgewähltes Sample an einem Prototyp deckelt die Befunde auf medium; anheben würde eine Wiederholung mit 5 Nutzern außerhalb des Teams oder ein Messprotokoll in der gebauten App.

## Timeline

Nach dem Clickdummy, etwa 30 Minuten je Teilnehmer; frühester Start nach der ersten Clickdummy-Runde. Aufwand sonst unknown.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Variante mit dem besseren Ergebnis wird der erste Schnitt; bei B zusätzlich EXP-04 vor dem Bau.
- If it fails: zurück zu den konkurrierenden Erklärungen der Unordnung; Redesign parken, nur die Korrekturen (STORY-05, STORY-06) bauen.
- If it is inconclusive: Wiederholung mit 5 Nutzern außerhalb des Teams; bis dahin nur Variante A, ohne Sessions als Zeilen.
