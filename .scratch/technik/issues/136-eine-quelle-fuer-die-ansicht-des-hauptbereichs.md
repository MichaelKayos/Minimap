# 136: Eine Quelle für die Ansicht des Hauptbereichs

**What to build:** Was der Hauptbereich zeigt, hat keinen Besitzer: vier Refs in `stores/terminals.ts`, eine Vereinigung in `split-view.ts`, Zustand des Boards in `stores/workflow.ts` und ein lokaler Ref in `EnvironmentView.vue`. `use-view-history.ts` baut daraus eine `View` aus acht Feldern und stellt sie durch eine Folge von Store-Aufrufen wieder her. `stores/terminals.ts` ist mit 1 428 Zeilen und 81 abhängigen Dateien fallows erstes Umbauziel.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../specs/fundament.md), Welle 4.

## Entwurf

- Stellen: `stores/terminals.ts:117-124,319`, `split-view.ts`, `stores/workflow.ts:205-207`, `EnvironmentView.vue:78`, `use-view-history.ts:28-38,72-95`. Folgen: `followReading` und `followSecondReading` sind fast gleich (`terminals.ts:488,505`), `promoteContent` (`:400`) übersetzt zwischen zwei Formen, `activate` (`:418-432`) hält Invarianten von Hand.
- `View` aus `view-history.ts` wird die Quelle, mit einer reinen Funktion `next(view, event)` und Tests als Tabelle. Ein Store `view` hält sie; Zurück und Vor setzen sie direkt.
- `stores/terminals.ts` behält nur den Lebenszyklus der Terminals (`openIds`, Warteschlange fürs Anhängen, Aufbau). Hinweise, Dialoge und Zustand des Ziehens ziehen aus (eigene Tickets für Hinweise und Overlays).
- In Schritten: erst die reine Funktion mit Tests neben dem heutigen Stand, dann die Leser umstellen, dann die alten Refs entfernen.
- `stores/terminals.ts:321` hält DOM-Elemente in einem Store: in die Komponente.

## Abnahmekriterien

- [ ] `use-view-history.ts` baut keine `View` mehr aus Feldern zusammen; Zurück und Vor setzen die `View`.
- [ ] `next(view, event)` ist rein und hat eine Tabelle mit den Übergängen.
- [ ] `stores/terminals.ts` hat unter 800 Zeilen und gibt weniger als 60 Mitglieder zurück (heute 105); Zahlen unter `## Comments`.
- [ ] E2E-Stufe `fake` ist grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
