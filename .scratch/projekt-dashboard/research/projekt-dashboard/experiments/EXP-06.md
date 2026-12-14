---
id: EXP-06
type: experiment
title: "Commits und geänderte Dateien seit dem letzten Besuch über Git lesen"
status: proposed
assumptions:
  - A-04
  - A-10
assumption_kind: feasibility
method: spike
success_criterion: "`git log --since` und `git diff --name-only` gegen den beim letzten Besuch gespeicherten Commit liefern im Hauptordner Commits und geänderte Dateien, laufen mit `-c core.fsmonitor=false` unter 500 ms in einem Repository mit 10 000 Commits und lassen sich in ein ADR fassen, das ADR 0016 und 0017 ergänzt"
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence: []
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-06: Commits und geänderte Dateien seit dem letzten Besuch über Git lesen

## Assumptions tested

- A-04 [hypothesis] Das Dashboard lässt sich aus vorhandenen oder lesbaren Daten ohne Modellaufruf, Hooks oder Änderung der Claude-Konfiguration bauen. — importance high, evidence level some
- A-10 [hypothesis] Commits und geänderte Dateien seit dem letzten Besuch lassen sich verlässlich aus Git lesen. — importance medium, evidence level none

## Method

Zeitbox 1 Tag: die beiden Befehle hinter `GitCli` ausprobieren, Laufzeit messen, Grenzfälle (Rebase, Force-Push, kein Git, Branchwechsel) aufschreiben, ADR-Entwurf (F-031, F-039, F-056, E-206).

## Success criterion

- Success: `git log --since` und `git diff --name-only` gegen den beim letzten Besuch gespeicherten Commit liefern im Hauptordner Commits und geänderte Dateien, laufen mit `-c core.fsmonitor=false` unter 500 ms in einem Repository mit 10 000 Commits und lassen sich in ein ADR fassen, das ADR 0016 und 0017 ergänzt.
- Failure: Laufzeit über 500 ms oder Grenzfälle, die falsche Listen liefern.
- Inconclusive: Spike nicht in der Zeitbox fertig.

## Sample

Das Minimap-Repository selbst und ein großes Open-Source-Repository.

## Timeline

1 Tag, nach dem Clickdummy.

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: Module „Commits“ und „Geänderte Dateien“ im Block „Seit deinem Besuch“, mit neuem ADR.
- If it fails: Nur Branch und Checkout-Zustand wie heute.
- If it is inconclusive: Grenzfälle einzeln klären.
