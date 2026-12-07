# 15: Komplexität in Explorer und Canvas senken

**What to build:** Die 17 Funktionen und Templates in Datei-Explorer, Vorschau und Canvas über den Komplexitätsschwellen sind zerlegt.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Keiner dieser Befunde liegt mehr über zyklomatisch 20 oder kognitiv 15 (`npm run quality -- health`):
  - [ ] `FileExplorer.vue` (`<template>`, `navigate`), `FilePreview.vue` (`<template>`)
  - [ ] `canvas/CanvasStyleBar.vue`, `canvas/CanvasNode.vue`, `canvas/CanvasMarkers.vue` (`<template>`), `canvas/CanvasView.vue` (`<template>`, `onKeydown`)
  - [ ] `src/renderer/src/canvas/document.ts` `cycle`, `canvas/interaction.ts` `keyAction` und `conflictLabel`, `canvas/flow.ts` `visiblePaths`
  - [ ] Löschen: `src/main/explorer/delete.ts` `deleteEntries`, `src/renderer/src/stores/deleting.ts` `remove`
  - [ ] `src/main/explorer/canvas-file.ts` `saveCanvas`, `src/main/explorer/file-list.ts` `listFiles`, `src/shared/canvas/merge.ts` `mergeRecord`
- [ ] Verhalten unverändert: vorhandene Tests grün; wo ein Template oder eine Funktion ohne Test zerlegt wird, kommt ein Test dazu, der das Verhalten vorher festhält.
- [ ] Keine Ausnahmen in `.fallowrc.jsonc` und keine `fallow-ignore`-Kommentare.
- [ ] `npm run check` und `npm run test:e2e` grün.

## Comments

Liste nach dem Bericht nach PR20 (`../research/fallow/bericht-2026-12-07-nach-pr20.md`, nur Befunde über zyklomatisch/kognitiv, ohne reine CRAP-Befunde). Entscheidung 6 in Ticket 05.
