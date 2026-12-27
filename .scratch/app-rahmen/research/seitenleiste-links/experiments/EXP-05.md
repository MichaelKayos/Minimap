---
id: EXP-05
type: experiment
title: Lassen sich gemerkte Reiter und alle Startwege der gewählten Struktur ohne neuen Schlüssel und ohne neuen Startweg abbilden?
status: proposed
assumptions:
  - A-20
  - A-23
  - A-05
  - A-19
  - A-21
assumption_kind: feasibility
method: spike
success_criterion: Die Werte explorer, sessions, worktrees, studio aus fixtures/app-settings/settings-2026-12.json bilden über readSettings ohne neuen Einstellungs-Schlüssel und ohne Datei unter src/main/ auf Orte der gewählten Variante ab, und jeder Startpunkt für Sessions im Klick-Dummy lässt sich einer vorhandenen Aktion aus use-sidebar-actions.ts zuordnen
iteration: ITER-01
requires_po_review: true
outcome: not-run
evidence:
  - E-128
  - E-129
  - E-145
  - E-227
  - E-228
  - E-229
  - E-139
tags: []
---

> Proposal — requires product-owner review. Not an approved experiment.

# EXP-05: Lassen sich gemerkte Reiter und alle Startwege der gewählten Struktur ohne neuen Schlüssel und ohne neuen Startweg abbilden?

## Assumptions tested

- A-20 [hypothesis] Die Werte `explorer`, `sessions`, `worktrees`, `studio` lassen sich auf neue Orte abbilden, ohne den Schlüssel `sidebarTabs` umzubenennen — importance high, evidence level some
- A-23 [hypothesis] Kein Startweg für Sessions in der neuen Seitenleiste umgeht die Absicherung gegen zwei Schreiber — importance high, evidence level some
- A-05 [hypothesis] Die Neuordnung gelingt ohne Änderung am Hauptprozess — importance medium, evidence level some
- A-19 [hypothesis] Gleichzeitig sichtbare Inhalte kosten keine zusätzliche Renderzeit — importance medium, evidence level some
- A-21 [hypothesis] Die E2E-Helfer fangen den Großteil der DOM-Änderungen ab — importance medium, evidence level some

## Method

Spike mit Zeitbox ein Tag (F-061, Spike 2, erweitert), nach dem Klick-Dummy und vor jedem Bau:

1. Abbildung: Die Ortsliste der in EXP-03 gewählten Variante als Picklist neben `SIDEBAR_TABS` skizzieren, `tabOf` mit einer Abbildung alter Werte versehen und `fixtures/app-settings/settings-2026-12.json` durch `readSettings` lesen (A-20, A-05).
2. Startwege: Jede Fläche des Klick-Dummys, die eine Session startet, öffnet, fortsetzt oder anhängt, in einer Tabelle einer Aktion aus `use-sidebar-actions.ts` zuordnen; die Absicherung liegt im Hauptprozess (F-145). Eine Fläche ohne passende Aktion ist ein neuer Startweg (A-23).
3. Wahlweise Spike 1 (A-19): Session-Baum mit 50, 200 und 500 Sessions in der Fake-Umgebung messen; die Schwelle setzt der Produktverantwortliche vorher (F-061).
4. E2E-Helfer `sidebarTab()`, `tab()`, `aside()`, `focusIn()`, `viewRow()` gegen das neue DOM-Schema prüfen und die Zahl betroffener Testdateien zählen (A-21).

## Success criterion

- Success: Alle vier alten Werte bilden ohne neuen Schlüssel und ohne Datei unter `src/main/` ab, und jeder Startpunkt des Klick-Dummys hat eine vorhandene Aktion.
- Failure: Die Abbildung braucht einen neuen Schlüssel oder eine Datei unter `src/main/`, oder ein Startpunkt braucht einen neuen IPC-Weg.
- Inconclusive: Die Zeitbox reicht nicht für alle vier Werte oder alle Startpunkte; oder die Variante ist bis zum Spike nicht gewählt.

## Sample

Code am Stand des Spikes, Variante aus EXP-03. Kein Nutzersample.

## Timeline

Ein Tag nach EXP-03. Größe des Spikes: xs nach 0dd16c364 (F-057).

## Result

Not run yet.

## Ethical check

Not needed.

## Decision impact

- If the criterion is met: A-20 und A-23 sind gestützt; der Bau ist ohne Änderung am Hauptprozess planbar, die Startwege sind Abnahmekriterien des ersten Schnitts.
- If it fails: Eine Migration nach Version oder ein neuer IPC-Weg wird eigenes Ticket vor dem Bau; das Risiko steigt auf medium bis high, die Variante mit weniger Abbildung (A) gewinnt.
- If it is inconclusive: Zeitbox einmal verlängern; ohne Ergebnis kein Bau.
