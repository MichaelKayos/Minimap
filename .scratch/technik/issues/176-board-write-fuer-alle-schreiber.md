---
stage: verify
---
# 176: `BoardWrite` für alle Schreiber des Boards und die Route

**What to build:** BoardWrite für alle Schreiber des Boards und die Route.

**Type:** task

**Blocked by:** [technik/175](175-terminals-teilen-follow-workflow-write-queue.md)

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 3.10, Größe S, Modell `sonnet`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: technik/175, Abweichung 1; entschieden am 10. Dezember 2026. **Was:** Paket 3.4 hat das Bündel aus Board, Dateien, Pfad, Konfiguration und Sprache als `BoardWrite` (`src/main/workflow/board.ts`) nur für `write-spec.ts` und `write-sunset.ts` eingeführt; `setFeatureSunset`, `editFeature` und `assignEpic` bauen es beim Eintritt, `createTicket`, `updateTicket` und `createFeature` nehmen die Teile weiter einzeln. Alle sechs Einstiege nehmen `BoardWrite`; die Route (`src/main/ipc/routes/workflow.ts`) baut es einmal je Anfrage. Verhalten unverändert.

## Abnahmekriterien

- [x] Kein Einstieg des Boards nimmt Board, Dateien, Pfad, Konfiguration oder Sprache als einzelne Parameter; Zahl der Parameter vorher und nachher im Ticket.
- [x] Die Tests ändern sich nur in den Aufrufen (Objekt statt Parameter), nicht in den Erwartungen.

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 3 (Nachtrag nach technik/175).
- 2026-12-10, umgesetzt (Paket 3.10). **Änderung:** Alle sechs Einstiege (`createTicket`, `updateTicket`, `createFeature`, `setFeatureSunset`, `editFeature`, `assignEpic`) und der Helfer `writeTicket` nehmen `BoardWrite` als erstes Argument; Board, Dateien, Pfad, Konfiguration und Sprache kommen nur noch daraus. Die Helfer `firstTicket` (write-feature) und `gatherFacts` (write-ticket) nehmen es ebenfalls. Die Route baut es mit `boardWriteOf` einmal je Anfrage; `BoardWrite` ist jetzt auch aus `src/main/workflow/index.ts` exportiert. **Zahlen (Parameter vorher, nachher):** `updateTicket` 8, 4; `writeTicket` 8, 4; `createTicket` 6, 2; `createFeature` 6, 2; `setFeatureSunset` 6, 2; `editFeature` 6, 2; `assignEpic` 6, 2.
  - Kriterium 1: erfüllt. Kein Einstieg nimmt die fünf Teile einzeln; Beleg: Signaturen in `write-ticket.ts`, `write-feature.ts`, `write-spec.ts`, `write-sunset.ts`, Typecheck grün.
  - Kriterium 2: erfüllt. In `tests/unit/main/workflow/workflow.test.ts` und `read-performance.test.ts` ändern sich nur die Aufrufe (Hilfsfunktion `write(overrides)` statt der Parameter; Konfiguration und Sprache als Überschreibung), keine Erwartung. `tests/unit/main/ipc/routes/workflow.test.ts` blieb unverändert.
  - **Geprüft:** `npm run typecheck`, `npm run lint` (0 Fehler), `vitest --project node` für `tests/unit/main/workflow` und `tests/unit/main/ipc` (222 Tests grün), `npm run quality:change -- --base feature/fundament` ohne Befund. **Nicht geprüft:** `npm run check`, E2E (laut Auftrag nicht gelaufen). Keine Abweichung vom Plan.
- 2026-12-10, Nach Review Welle 3: Kommentare an `BoardState` und `BoardWrite` in `src/main/workflow/board.ts` nachgezogen (jeder Schreiber bekommt `BoardWrite`, die Route baut es mit `boardWriteOf`). Feld `BoardWrite.board` heißt jetzt `state` (Typ `BoardState`); angepasst: `write-spec.ts`, `write-ticket.ts`, `ipc/routes/workflow.ts`, `tests/unit/main/workflow/workflow.test.ts`, `read-performance.test.ts`. `npx vitest run --project node tests/unit/main/workflow tests/unit/main/ipc`: 20 Dateien, 224 Tests grün; `npm run typecheck` grün.
- 2026-12-10, Ende Welle 3: `npm run check` grün (522 Testdateien), `test:e2e` grün, `quality:change` gegen PR 20 ohne neuen Befund, Standards- und Spec-Review durch, CI auf PR 20 grün. Alle Kriterien erfüllt, in die Prüfspalte.
