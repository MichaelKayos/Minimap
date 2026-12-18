# 21: Komplexität in Explorer und Canvas senken

**Früher:** `codebase-quality/15`

**What to build:** Die 17 Funktionen und Templates in Datei-Explorer, Vorschau und Canvas über den Komplexitätsschwellen sind zerlegt.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Keiner dieser Befunde liegt mehr über zyklomatisch 20 oder kognitiv 15 (`npm run quality -- health`):
  - [x] `FileExplorer.vue` (`<template>`, `navigate`), `FilePreview.vue` (`<template>`)
  - [x] `canvas/CanvasStyleBar.vue`, `canvas/CanvasNode.vue`, `canvas/CanvasMarkers.vue` (`<template>`), `canvas/CanvasView.vue` (`<template>`, `onKeydown`)
  - [x] `src/renderer/src/canvas/document.ts` `cycle`, `canvas/interaction.ts` `keyAction` und `conflictLabel`, `canvas/flow.ts` `visiblePaths`
  - [x] Löschen: `src/main/explorer/delete.ts` `deleteEntries`, `src/renderer/src/stores/deleting.ts` `remove`
  - [x] `src/main/explorer/canvas-file.ts` `saveCanvas`, `src/main/explorer/file-list.ts` `listFiles`, `src/shared/canvas/merge.ts` `mergeRecord`
- [ ] Verhalten unverändert: vorhandene Tests grün; wo ein Template oder eine Funktion ohne Test zerlegt wird, kommt ein Test dazu, der das Verhalten vorher festhält.
- [x] Keine Ausnahmen in `.fallowrc.jsonc` und keine `fallow-ignore`-Kommentare.
- [x] `npm run check` und `npm run test:e2e` grün.

## Comments

Liste nach dem Bericht nach PR20 (`../research/fallow/bericht-2026-12-07-nach-pr20.md`, nur Befunde über zyklomatisch/kognitiv, ohne reine CRAP-Befunde). Entscheidung 6 in Ticket 05.

### Umsetzung (Agent, Branch `cq/complexity-explorer-canvas`)

Gemessen mit `node scripts/quality.mjs health --complexity`, zyklomatisch/kognitiv vorher → nachher („–“: unter der Meldeschwelle von fallow):

| Ziel | vorher | nachher |
| --- | --- | --- |
| `FileExplorer.vue` `navigate` | 50/39 | 15/11 |
| `FileExplorer.vue` `<template>` | 13/24 | – |
| `FilePreview.vue` `<template>` | 29/49 | – |
| `CanvasStyleBar.vue` `<template>` | 37/62 | – |
| `CanvasNode.vue` `<template>` | 18/44 | – |
| `CanvasMarkers.vue` `<template>` | 13/31 | – |
| `CanvasView.vue` `<template>` | 11/19 | – |
| `CanvasView.vue` `onKeydown` | 21/11 | – (neu `ownsKey` 13/9) |
| `document.ts` `cycle` | 27/41 | 12/15 |
| `interaction.ts` `keyAction` | 19/22 | – |
| `interaction.ts` `conflictLabel` | 16/16 | – |
| `flow.ts` `visiblePaths` | 15/21 | – |
| `delete.ts` `deleteEntries` | 15/27 | – |
| `deleting.ts` `remove` | 14/18 | – |
| `canvas-file.ts` `saveCanvas` | 19/30 | – |
| `file-list.ts` `listFiles` | 16/26 | – |
| `merge.ts` `mergeRecord` | 18/22 | 10/12 (neu `pickField` 10/7) |

Keine neue Funktion liegt über der Schwelle (höchste: `otherKeyUsed` in `FileExplorer.vue` 13/13). Duplikate: 57 → 56 Gruppen, keine neue. Unbenutzte Exporte: keine neuen.

Neue Bausteine:

- Komponenten: `ExplorerEntryRow.vue`, `FilePreviewContent.vue`, `FilePreviewCode.vue`, `canvas/CanvasTextBody.vue`, `canvas/CanvasFileBody.vue`, `canvas/CanvasLinkBody.vue`, `canvas/CanvasColorSwatches.vue`, `canvas/CanvasStyleSection.vue`.
- Reine Module: `explorer-keys.ts` (Pfeiltasten im Baum) und `canvas/style-choices.ts` (Felder der Stilleiste).
- Der Kopf von `FileExplorer.vue` ist unverändert. Zerlegt sind nur der Baum und `navigate`.

Tests:

- Neu, gegen den Stand vorher geprüft:
  - Komponententests ohne DOM über `vue/server-renderer` (`components/render.testutil.ts`) für `CanvasNode`, `CanvasStyleBar` und `CanvasMarkers`. Sie prüfen gezielt Texte, Klassen und Attribute, nicht ganze Templates.
  - Alle drei liefen auch gegen die alten Komponenten (Stand c522db6) grün.
- Neu, nur für den Stand danach (kein Test vor der Zerlegung):
  - `FilePreviewContent.test.ts`, deckt auch `FilePreviewCode` ab.
  - `explorer-keys.test.ts`, `style-choices.test.ts`.
- Ergänzt:
  - `merge.test.ts`, `interaction.test.ts`, `flow.test.ts`, `canvas-file.test.ts`.
  - `deleting.test.ts`: Ergebnisse, endgültiges Löschen, Abbruch, teilweise gelöscht bei Fehler.
- `npm run check` grün: 1679 Tests, 14 übersprungen.

Abweichungen:

- `vitest.config.ts` lädt jetzt `@vitejs/plugin-vue`, damit die Tests `.vue`-Dateien rendern können. Die Coverage schließt `.vue` weiter nicht ein.
- Die Regel für die Karte in `CanvasNode.vue` heißt jetzt `.link-card, .file :deep(.card)`, weil die Karte einer Datei in `CanvasFileBody.vue` liegt. So entsteht kein CSS-Duplikat.
- Kleine scoped Regeln sind in die neuen Kinder kopiert, weil scoped CSS nicht in Kindkomponenten greift:
  - `.icon` und `.name` in `ExplorerEntryRow.vue`
  - `.plain` in `CanvasTextBody.vue` und `CanvasFileBody.vue`
  - `.notice` in `FilePreviewContent.vue`

Nicht geprüft:

- `npm run test:e2e` ist nicht gelaufen; er läuft zentral.
- Das Aussehen ist nicht in der App angesehen.
- Die Zerlegung von `FilePreview.vue` (Template) und `FileExplorer.vue` (Template, `navigate`) ist nicht durch einen Test von vorher abgesichert. Deshalb bleibt das Kriterium „Verhalten unverändert“ offen.
- Symlink- und Rechte-Tests sind unter Windows übersprungen.
- `branch-watch.test.ts` schlug einmal im Gesamtlauf fehl und lief allein grün (schon vorher wackelig, nicht berührt).

Zusammengeführt auf `claude/codebase-quality-tickets` (2026-12-08): Ticket 15 hatte `CanvasNotice` und `KeyAction` nicht mehr exportiert, die Zerlegung von `CanvasView.vue` importiert sie; wieder exportiert (eigener Commit). In `CanvasStyleBar.vue` gilt die Fassung dieses Tickets, sie löst die Klon-Gruppe aus Ticket 17 mit auf. `npm run check` grün; `npm run test:e2e` auf dem Endstand grün (fake 145, real 3, sprache 1, englisch 2; ein voriger Lauf hatte drei zeitabhängige Fehlschläge in Workflow-Board und Raster-Popup, die im erneuten Lauf derselben Stufe bestanden). Ein unabhängiges Review hat die zerlegten Funktionen und Vorlagen mit dem alten Code verglichen und nichts gefunden, was das Verhalten ändert. Das Kriterium „Verhalten unverändert“ bleibt trotzdem offen, weil für `FilePreview` und `FileExplorer` (`<template>`, `navigate`) kein Test vor der Zerlegung geschrieben wurde.
