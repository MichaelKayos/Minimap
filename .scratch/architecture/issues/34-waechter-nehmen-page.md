---
stage: verify
---
# 34: Wächter nehmen `Page`

**Früher:** `technik/68`

**What to build:** Die sechs Wächter, die ihren Bereich über `scopeOf` holen, nehmen `Page` statt `WebContents`. Reiner Typwechsel.

**Type:** task

**Blocked by:** 32

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt B1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `explorer/watch.ts`, `explorer/preview-watch.ts`, `explorer/canvas-watch.ts`, `explorer/file-search.ts`, `workflow/watch.ts`, `git/branch-watch.ts`.

## Dateien

- die sechs Dateien und ihre Tests

## Abnahmekriterien

- [x] Die sechs Dateien importieren `electron` nicht mehr.
- [x] Keine Änderung zur Laufzeit.
- [x] `npm run check` grün.

## Comments

- Außerhalb der sechs Dateien, nur Typen: `ipc/routes/workflow.ts` (`publishConfigTo`, `publishTemplatesTo` nehmen `Page`; sie bekommen die Seite aus den Rückrufen `onRepoConfigChange`/`onTemplatesChange` von `workflow/watch.ts` und brauchen nur `isDestroyed` und `send`). Die Datei importiert `electron` damit nicht mehr.
- `workflow/watch.test.ts`: die gehörte Seite ist als `Page` getippt. Die übrigen Tests der Wächter bleiben unverändert (ihre Attrappen sind als `WebContents` gecastet, das `Page` erfüllt).
- chokidar bleibt (46).
- Nicht geprüft: E2E zu Datei-Wächtern in Explorer, Canvas, Vorschau und Board sowie zur Branch-Anzeige (nur Unit-Tests gelaufen). Zur Laufzeit ändert sich nichts.
