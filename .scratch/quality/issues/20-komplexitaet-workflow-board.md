---
stage: verify
---
# 20: Komplexität im Workflow-Board senken

**Früher:** `codebase-quality/14`

**What to build:** Die 28 Funktionen und Templates im Workflow-Board über den Komplexitätsschwellen sind zerlegt.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Keiner dieser Befunde liegt mehr über zyklomatisch 20 oder kognitiv 15 (`npm run quality -- health`):
  - [x] `WorkflowBoard.vue` (`<template>`, `onKeydown`)
  - [x] `TicketDetails.vue`, `FeatureList.vue`, `WorkflowConfigDialog.vue`, `ConfigSourceLine.vue`, `TicketState.vue`, `EditFeatureDialog.vue`, `TicketBrief.vue`, `TicketReferences.vue`, `TicketNotices.vue` (`<template>`)
  - [x] `TicketStatusMenu.vue` `onMenuKey`, `NewTicketDialog.vue` (`<template>`, `create`)
  - [x] Vorlagen: `ConfigTemplatesTab.vue` (`<template>`, zwei Pfeilfunktionen), `TemplatePicker.vue` und `NewFeatureDialog.vue` (`<template>`), `src/main/workflow/templates.ts` (Pfeilfunktion)
  - [x] `src/main/workflow/write.ts`: `applyChange`, `createFeature`, `writeNewTicket`, `setFeatureSunset`
  - [x] `src/main/workflow/read.ts` `readFeature`, `src/main/workflow/repo-config.ts` (Pfeilfunktion)
  - [x] `src/shared/workflow/config.ts` `normalizeConfig`, `src/shared/workflow/markdown.ts` `ticketPart`
- [x] Verhalten unverändert: vorhandene Tests grün; wo ein Template oder eine Funktion ohne Test zerlegt wird, kommt ein Test dazu, der das Verhalten vorher festhält.
- [x] Keine Ausnahmen in `.fallowrc.jsonc` und keine `fallow-ignore`-Kommentare.
- [x] `npm run check` und `npm run test:e2e` grün.

## Comments

Liste nach dem Bericht nach PR20 (`../research/fallow/bericht-2026-12-07-nach-pr20.md`, nur Befunde über zyklomatisch/kognitiv, ohne reine CRAP-Befunde). Entscheidung 6 in Ticket 05.

### Umsetzung (20, Branch `cq/complexity-board`)

Gemessen mit `fallow health` (Schwellen 1/1, damit auch Werte unter der Schwelle erscheinen), zyklomatisch/kognitiv vorher → nachher:

| Befund | vorher | nachher |
|---|---|---|
| `WorkflowBoard.vue` `<template>` | 72/145 | 11/12 |
| `WorkflowBoard.vue` `onKeydown` | 23/15 | 4/4 |
| `TicketDetails.vue` `<template>` | 57/146 | 9/13 |
| `FeatureList.vue` `<template>` | 31/83 | 8/14 |
| `WorkflowConfigDialog.vue` `<template>` | 38/92 | 7/13 |
| `ConfigSourceLine.vue` `<template>` | 24/40 | 7/7 |
| `TicketState.vue` `<template>` | 22/35 | 10/13 |
| `EditFeatureDialog.vue` `<template>` | 18/20 | 10/11 |
| `TicketBrief.vue` `<template>` | 15/37 | 4/5 |
| `TicketReferences.vue` `<template>` | 12/19 | 9/15 |
| `TicketNotices.vue` `<template>` | 10/19 | 7/13 |
| `TicketStatusMenu.vue` `onMenuKey` | 16/17 | 4/3 |
| `NewTicketDialog.vue` `<template>` | 24/30 | 9/13 |
| `NewTicketDialog.vue` `create` | 18/24 | 9/8 |
| `ConfigTemplatesTab.vue` `<template>` | 53/83 | 12/14 |
| `ConfigTemplatesTab.vue` Pfeilfunktion `watch(lists)` | 15/16 | 6/4 |
| `ConfigTemplatesTab.vue` Pfeilfunktion in `entryRows` | 7/16 | 2/1 |
| `TemplatePicker.vue` `<template>` | 18/26 | 10/15 |
| `NewFeatureDialog.vue` `<template>` | 10/17 | 7/14 |
| `templates.ts` Pfeilfunktion in `writeTemplate` | 13/16 | 12/15 |
| `write.ts` `applyChange` | 42/47 | unter 2/1 (Tabelle je Art der Änderung) |
| `write.ts` `createFeature` | 23/26 | 8/7 |
| `write.ts` `writeNewTicket` | 18/31 | 9/10 |
| `write.ts` `setFeatureSunset` | 14/19 | 9/7 |
| `read.ts` `readFeature` | 18/16 | 6/4 |
| `repo-config.ts` Pfeilfunktion in `writeRepoConfig` | 16/18 | 13/15 |
| `config.ts` `normalizeConfig` | 32/38 | 6/5 |
| `markdown.ts` `ticketPart` | 11/18 | 2/1 |

Keine neue Funktion und kein neues Template liegt über einer Schwelle (höchste: `TicketFields.vue` `<template>` 11/15, `featureContents` 10/6). `TicketReferences`, `TemplatePicker`, `TicketFields` und die beiden Pfeilfunktionen in `templates.ts`/`repo-config.ts` liegen mit kognitiv 15 genau auf der Schwelle, also nicht darüber.

Vorgehen:

- **Main/Shared:** `applyChange` ist eine Tabelle `changeHandlers` je `kind` (Typ erzwingt alle Arten). `createFeature` zerfällt in `ensureRoot`, `claimFeatureFolder`, `writeFeatureFiles`; `writeNewTicket` in `prepareAssets`, `usedNumbers`, `newTicketText`, `writeTicketFiles` (mit `makeFolder`); `setFeatureSunset` in `sunsetTickets`, `writeSunsetSpec`, `reviveTickets`. `readFeature` in `featureContents`, `readSpec`, `readTickets`. `normalizeConfig` in `normalizeColumns`, `normalizeMapping`, `sessionTargetOf`, `templateOf`, `switchOf`. `ticketPart` in `skippedRanges` mit `onFence`/`onHeading`. Das Muster „Temp-Datei, noch einmal lesen, ersetzen“ steht jetzt einmal als `replaceChecked` in `write.ts` und dient `writeSpec`, `writeRepoConfig` und `writeTemplate`; das erneute Lesen bleibt je Aufrufer dasselbe (`readText`, bei Vorlagen `readFileOf`).
- **Oberfläche:** Entscheidungen aus Skripten in reine, getestete Module: `board-view.ts` (`boardShortcut`, `canWorkOn`, `hintsOf`), `status-menu-keys.ts`, `ticket-state.ts`, `new-ticket-form.ts`, neue Helfer in `config-form.ts`/`template-form.ts`; die Logik für den nächsten Schritt im Ticket als Composable `ticket-next-step.ts`. Templates zerlegt in Kind-Komponenten mit gleichem DOM (Board*, Ticket*, Config*, Template*, Feature*), Ausdrücke in Computeds. Stile wurden mit dem Markup wörtlich in die Kinder verschoben, sonst nicht geändert.

Tests dazu: `src/shared/workflow/config.test.ts` (neu, 13 Fälle zu `normalizeConfig`, vor dem Zerlegen gegen den alten Stand grün), ein Fall in `markdown.test.ts` zu `ticketPart` (ebenso vorher grün), `board-view.test.ts`, `status-menu-keys.test.ts`, `ticket-state.test.ts`, `new-ticket-form.test.ts` sowie Fälle in `config-form.test.ts` und `template-form.test.ts`. Die Main-Funktionen deckten `workflow.test.ts` und `templates.test.ts` schon ab.

Komponententests (SSR über `vue/server-renderer`, gezielte Prüfungen auf Texte, Klassen, Attribute und Anzahlen) für alle 14 zerlegten Templates: `WorkflowBoard`, `TicketDetails`, `TicketState`, `TicketBrief`, `TicketReferences`, `TicketNotices`, `FeatureList`, `EditFeatureDialog`, `NewTicketDialog`, `NewFeatureDialog`, `ConfigTemplatesTab`, `WorkflowConfigDialog`, `ConfigSourceLine`, `TemplatePicker` (je `<Name>.test.ts`, zusammen 89 Fälle). Alle liefen auch gegen die Komponenten aus 36467e7 grün (alte `.vue`-Dateien vorübergehend ausgecheckt, Tests laufen lassen, zurückgeholt). Dafür liegen `render.testutil.ts` und der Eintrag `plugins: [vue()]` in `vitest.config.ts` hier wortgleich wie in Ticket 21 (c660505), damit beide beim Zusammenführen übereinstimmen. Nicht festgehalten sind Zustände, die erst nach Eingabe, Klick, Ziehen oder einer Antwort des Hauptprozesses entstehen (etwa Ziehen und Ablegen auf dem Board, Bestätigungsfragen, Fehlermeldungen nach dem Speichern); die prüft weiter E2E.

Grenzen und Hinweise:

- Stilregeln: Ein Skript hat alle scoped Regeln der Workflow-Komponenten vorher und nachher verglichen. Jede Regel steht nachher genau einmal da, nur `.muted` dreimal mehr (s. u.); Regeln, die im Elternteil blieben und ein Kind treffen, treffen dessen einziges Wurzelelement.
- Kein Bildvergleich vorher/nachher. Kleine bekannte Abweichungen ohne sichtbare Wirkung: der Speichern-Knopf im Reiter „Vorlagen“ hat im `textContent` kein führendes Leerzeichen mehr; `ConfigCodeText` und `ConfigColumnOptions` erzeugen unsichtbare Fragment-Anker.
- Überschneidung mit Ticket 17: Die Stilregeln von `WorkflowBoard.vue`, `TicketDetails.vue`, `FeatureList.vue`, `WorkflowConfigDialog.vue` und `ConfigTemplatesTab.vue` stehen jetzt teils in den neuen Kind-Komponenten. Das Duplikat `.count-filter` mit `EnvironmentView.vue` liegt jetzt in `BoardSummary.vue`. Die Regel `.muted` steht in `TicketDetails`, `TicketFields`, `TicketBlockerItem` und `TicketSessionItem` (kopiert, nicht verschoben). `ConfigCodeText.vue` ersetzt die dreifache `codeParts`-Schleife.

Prüfungen: `npm run check` grün (Exit 0; 177 Testdateien, 1775 Tests). `npm run test:e2e` vor und nach dem Umbau grün (Exit 0; 145 + 3 + 1 + 1 bestanden; danach kamen nur Tests, `render.testutil.ts` und `vitest.config.ts` dazu). `fallow dead-code` 0 → 0 Befunde, `fallow dupes` 21 → 21 Gruppen (nur das `.count-filter`-Duplikat zeigt auf die neue Datei). `fallow health` 227 → 171 Befunde; neu sind nur zwei reine CRAP-Befunde: `footerHint` (unverändert aus `TicketDetails.vue` nach `ticket-next-step.ts` verschoben, dort schon CRAP) und `featureContents` in `read.ts` (zyklomatisch 10). Keine `fallow-ignore`-Kommentare, `.fallowrc.jsonc` unverändert.

Nach dem Review (2026-12-08, Commit 64bef4a): Der offene Zustand der Spalten-Erklärung (`infoOpen`) lag nach der Zerlegung in `BoardColumns`, das nur im Board-Layout eingehängt ist; ein Wechsel zur Liste und zurück schloss sie. Er liegt wieder im `WorkflowBoard` (`v-model:info-open`). Die Regel für den Titel archivierter Tickets steht wieder direkt nach der für geschlossene, im selben Stylesheet (`BoardTicketTitle.vue`), damit die Reihenfolge der CSS-Teile im Bündel sie nicht umdreht. `npm run check` und `npm run test:e2e` auf dem Endstand grün.
