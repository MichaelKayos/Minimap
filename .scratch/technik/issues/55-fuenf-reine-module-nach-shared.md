# 55: Fünf reine Module nach `src/shared`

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

- [ ] Die fünf Module liegen unter `src/shared` und erfüllen dessen Lint-Grenzen (kein Node-Kern, kein Electron).
- [ ] `npm run quality` meldet keine neuen ungenutzten Exporte.
- [ ] `npm run check` grün.

## Comments
