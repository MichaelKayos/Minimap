# 14: Komplexität im Workflow-Board senken

**What to build:** Die 28 Funktionen und Templates im Workflow-Board über den Komplexitätsschwellen sind zerlegt.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Keiner dieser Befunde liegt mehr über zyklomatisch 20 oder kognitiv 15 (`npm run quality -- health`):
  - [ ] `WorkflowBoard.vue` (`<template>`, `onKeydown`)
  - [ ] `TicketDetails.vue`, `FeatureList.vue`, `WorkflowConfigDialog.vue`, `ConfigSourceLine.vue`, `TicketState.vue`, `EditFeatureDialog.vue`, `TicketBrief.vue`, `TicketReferences.vue`, `TicketNotices.vue` (`<template>`)
  - [ ] `TicketStatusMenu.vue` `onMenuKey`, `NewTicketDialog.vue` (`<template>`, `create`)
  - [ ] Vorlagen: `ConfigTemplatesTab.vue` (`<template>`, zwei Pfeilfunktionen), `TemplatePicker.vue` und `NewFeatureDialog.vue` (`<template>`), `src/main/workflow/templates.ts` (Pfeilfunktion)
  - [ ] `src/main/workflow/write.ts`: `applyChange`, `createFeature`, `writeNewTicket`, `setFeatureSunset`
  - [ ] `src/main/workflow/read.ts` `readFeature`, `src/main/workflow/repo-config.ts` (Pfeilfunktion)
  - [ ] `src/shared/workflow/config.ts` `normalizeConfig`, `src/shared/workflow/markdown.ts` `ticketPart`
- [ ] Verhalten unverändert: vorhandene Tests grün; wo ein Template oder eine Funktion ohne Test zerlegt wird, kommt ein Test dazu, der das Verhalten vorher festhält.
- [ ] Keine Ausnahmen in `.fallowrc.jsonc` und keine `fallow-ignore`-Kommentare.
- [ ] `npm run check` und `npm run test:e2e` grün.

## Comments

Liste nach dem Bericht nach PR20 (`../research/fallow/bericht-2026-12-07-nach-pr20.md`, nur Befunde über zyklomatisch/kognitiv, ohne reine CRAP-Befunde). Entscheidung 6 in Ticket 05.
