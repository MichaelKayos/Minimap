---
stage: verify
---

# 23: Fünf reine Module nach `src/shared`

**Früher:** `technik/55`

**What to build:** Fünf Module des Hauptprozesses, die heute schon rein sind, ziehen samt Tests unverändert nach `src/shared`: `sessions/continuations`, `sessions/subagent-status`, `adapters/claude-data/transcript-lines`, `rename/prompt-screen`, `workflow/pending-links` (zusammen 309 Zeilen).

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt D1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Ziele: `src/shared/sessions/`, `src/shared/claude-data/`, `src/shared/rename/`, `src/shared/workflow/`. Wo es den Ordner schon gibt, dessen Benennung folgen.
- Nur verschieben und Importe anpassen, keine inhaltliche Änderung.

## Dateien

- die fünf Module mit ihren Tests und alle Importe darauf

## Risiken

- fallow meldet ungenutzte Exporte, wenn ein Export nur noch im Test gebraucht wird.

## Abnahmekriterien

- [x] Die fünf Module liegen unter `src/shared` und erfüllen dessen Lint-Grenzen (kein Node-Kern, kein Electron).
- [x] `npm run quality` meldet keine neuen ungenutzten Exporte.
- [x] `npm run check` grün.

## Comments

- Umgesetzt mit `git mv`: `src/shared/sessions/continuations.ts`, `src/shared/sessions/subagent-status.ts`, `src/shared/claude-data/transcript-lines.ts`, `src/shared/rename/prompt-screen.ts`, `src/shared/workflow/pending-links.ts`, jeweils mit Test daneben (`transcript-lines` hatte keinen eigenen Test). `npm run check` grün (3703 Tests), fallow: 0 tote Exporte.
- Abweichung von „unverändert“: `subagent-status.ts` importierte die Typen `SubagentMeta` und `Ending` aus `src/main/ports/claude-data.ts`; `src/shared` darf nichts aus `src/main` importieren. Die Parameter sind jetzt strukturell typisiert (`{ ended: boolean }` und `{ at: number; ended: boolean } | undefined`), gleiche Form, keine Änderung im Verhalten. Die Typen in `ports/claude-data.ts` bleiben, wo sie sind.
- Importe innerhalb der verschobenen Dateien auf `src/shared` verkürzt (`'../session'` statt `'../../shared/session'`). Angepasst: `adapters/claude-data/{history,jsonl-reader,settings,started-sessions,subagents}.ts`, `sessions/session-list.ts`, `rename/rename.ts`, `ipc/routes/workflow.ts` und das `vi.mock` in `ipc/routes/workflow.test.ts`.
- Alte Pfade in `docs/review/review.md` und `docs/review/spec.md` sind Befunde von damals und bleiben.
