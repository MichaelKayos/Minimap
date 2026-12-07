# 16: Komplexität im übrigen Code senken

**What to build:** Die 24 übrigen Funktionen und Templates über den Komplexitätsschwellen (Sessions, Suche, Adapter, Terminal, Projekt-Einrichtung, E2E-Gerüst) sind zerlegt.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Keiner dieser Befunde liegt mehr über zyklomatisch 20 oder kognitiv 15 (`npm run quality -- health`):
  - [ ] `EnvironmentView.vue`, `SessionTile.vue`, `SessionHeader.vue`, `SessionSwitcher.vue`, `StartPage.vue`, `NewSessionDialog.vue`, `ReadingView.vue`, `FolderSearch.vue` (`<template>`)
  - [ ] `FileSearch.vue` (`<template>`, `nameParts`)
  - [ ] `src/main/adapters/claude-data/`: `jsonl-reader.ts` `summarizeTranscript`, `transcripts.ts` `update`, `history.ts` `readHistory`, `settings.ts` `repositoryRoot`
  - [ ] `src/main/stop-from-window.ts` `stopFromWindow`, `src/main/sessions/activity.ts` `pollOnce`, `src/renderer/src/preview/frontmatter.ts` `parseProperties`
  - [ ] Terminal: `src/renderer/src/terminal-keys.ts` `keyActionOf`, `src/main/windows-pty.ts` `handleMessage`
  - [ ] `scripts/scratch-migration/rewrite.mjs` (Pfeilfunktion)
  - [ ] Projekt-Einrichtung: `SetupDialog.vue` (`<template>`), `src/main/setup/setup.ts` `runSetup`, `src/main/setup/plan.ts` `planContent`
  - [ ] E2E-Gerüst: `tests/e2e/support/harness.mjs` `keys`
- [ ] Verhalten unverändert: vorhandene Tests grün; wo ein Template oder eine Funktion ohne Test zerlegt wird, kommt ein Test dazu, der das Verhalten vorher festhält.
- [ ] Keine Ausnahmen in `.fallowrc.jsonc` und keine `fallow-ignore`-Kommentare.
- [ ] `npm run check` und `npm run test:e2e` grün.

## Comments

Liste nach dem Bericht nach PR20 (`../research/fallow/bericht-2026-12-07-nach-pr20.md`, nur Befunde über zyklomatisch/kognitiv, ohne reine CRAP-Befunde). Entscheidung 6 in Ticket 05.
