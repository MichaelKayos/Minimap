---
stage: verify
---
# 22: Komplexität im übrigen Code senken

**Früher:** `codebase-quality/16`

**What to build:** Die 24 übrigen Funktionen und Templates über den Komplexitätsschwellen (Sessions, Suche, Adapter, Terminal, Projekt-Einrichtung, E2E-Gerüst) sind zerlegt.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Keiner dieser Befunde liegt mehr über zyklomatisch 20 oder kognitiv 15 (`npm run quality -- health`):
  - [x] `EnvironmentView.vue`, `SessionTile.vue`, `SessionHeader.vue`, `SessionSwitcher.vue`, `StartPage.vue`, `NewSessionDialog.vue`, `ReadingView.vue`, `FolderSearch.vue` (`<template>`)
  - [x] `FileSearch.vue` (`<template>`, `nameParts`)
  - [x] `src/main/adapters/claude-data/`: `jsonl-reader.ts` `summarizeTranscript`, `transcripts.ts` `update`, `history.ts` `readHistory`, `settings.ts` `repositoryRoot`
  - [x] `src/main/stop-from-window.ts` `stopFromWindow`, `src/main/sessions/activity.ts` `pollOnce`, `src/renderer/src/preview/frontmatter.ts` `parseProperties`
  - [x] Terminal: `src/renderer/src/terminal-keys.ts` `keyActionOf`, `src/main/windows-pty.ts` `handleMessage`
  - [x] `scripts/scratch-migration/rewrite.mjs` (Pfeilfunktion)
  - [x] Projekt-Einrichtung: `SetupDialog.vue` (`<template>`), `src/main/setup/setup.ts` `runSetup`, `src/main/setup/plan.ts` `planContent`
  - [x] E2E-Gerüst: `tests/e2e/support/harness.mjs` `keys`
- [x] Verhalten unverändert: vorhandene Tests grün; wo ein Template oder eine Funktion ohne Test zerlegt wird, kommt ein Test dazu, der das Verhalten vorher festhält.
- [x] Keine Ausnahmen in `.fallowrc.jsonc` und keine `fallow-ignore`-Kommentare.
- [x] `npm run check` und `npm run test:e2e` grün.

## Comments

Liste nach dem Bericht nach PR20 (`../research/fallow/bericht-2026-12-07-nach-pr20.md`, nur Befunde über zyklomatisch/kognitiv, ohne reine CRAP-Befunde). Entscheidung 6 in Ticket 05.

**Umsetzung (22, Agent):** Reine Umbauten, Verhalten und Aussehen sollen gleich bleiben. Gemessen mit `node scripts/quality.mjs health --format json`, Werte zyklomatisch/kognitiv. „Darunter“ heißt: kein Befund mehr über 20/15.

Vorher → nachher:
- `SessionHeader.vue` 20/16 → darunter (`stoppable` umfasst `reading`, Computed `statusTitle`).
- `SessionTile.vue` 21/30 → darunter (Computeds `summary`, `pulseStyle`, `openLabel`, `statusTitle`, Funktion `showMenu`; neue Kindkomponente `TileSurface.vue` für die Fläche über dem Terminal).
- `StartPage.vue` 20/33 → darunter (neue Kindkomponente `RecentCard.vue`, eine Karte der zuletzt geöffneten Ordner mit `<li>` als Wurzel; Computeds `noEnvironments`, `overviewFailed`).
- `NewSessionDialog.vue` 25/32 → darunter (neue Kindkomponenten `PermissionModes.vue` und `TicketPreset.vue`, Computed `summaryToggle`, ein `<template v-if="changed">` um Zurücksetzen und Hinweis).
- `ReadingView.vue` 15/28 → darunter (Helfer `htmlOf`, `authorOf`, `toolLabelOf`; Computeds `half`, `shownHistory`).
- `FolderSearch.vue` 16/25 → darunter (Computeds `listAria`, `placeholder`, `hitsHint`).
- `FileSearch.vue` 21/22 und `nameParts` 12/19 → darunter (`nameParts` in `src/renderer/src/search/name-parts.ts`, Computeds `activeDescendant`, `busy`, `loadingLabel`, `countText`).
- `SetupDialog.vue` 33/59 → darunter (neue Kindkomponenten `CreatedPaths.vue`, `SetupPlanList.vue`, `SetupActions.vue`; Computeds für Textwahl und Bedingungen). Die Listen haben die Klassen `.plan`/`.paths` an ihrer Wurzel, so gilt die gemeinsame Regel `.plan, .paths` im Dialog unverändert weiter.
- `jsonl-reader.ts` `summarizeTranscript` 22/22, `transcripts.ts` `update` 20/22, `history.ts` `readHistory` 13/25, `settings.ts` `repositoryRoot` 8/17 → darunter.
- `stop-from-window.ts` `stopFromWindow` 15/21, `activity.ts` `pollOnce` 9/17, `frontmatter.ts` `parseProperties` 19/38 → darunter.
- `terminal-keys.ts` `keyActionOf` 20/19, `windows-pty.ts` `handleMessage` 14/19 → darunter.
- `rewrite.mjs` (Pfeilfunktion) 16/17, `setup.ts` `runSetup` 22/25, `plan.ts` `planContent` 11/17, `harness.mjs` `keys` 8/17 → darunter.
- Keine neue Funktion liegt über den Schwellen. Keine neuen Dupes: Bestehende Dupes sind mit dem Code gewandert, ein Dupe in `SetupDialog.vue` ist weg (21 → 20 Gruppen).

**Zurückgestellt:** `EnvironmentView.vue` (77/82) und `SessionSwitcher.vue` (14/28) sind unberührt, weil sessions/42 sie gerade umbaut. Deshalb bleiben die erste Template-Zeile und das Oberkriterium offen. Das gehört nach sessions/42 in ein Folgeticket oder hierher zurück.

**Neue Tests, die das Verhalten vorher festhalten** (jeweils gegen den alten und den neuen Stand grün):
- Neu: `stop-from-window.test.ts`, `scratch-migration/rewrite.test.ts` (führt das Skript in einem Temp-Ordner aus), `search/name-parts.test.ts`.
- Komponenten neu: `SessionHeader`, `SessionTile`, `TileSurface`, `StartPage`, `RecentCard`, `NewSessionDialog`, `PermissionModes`, `ReadingView`, `FolderSearch`, `FileSearch`, `setup/SetupDialog`, `setup/SetupParts`.
- Ergänzt: `frontmatter`, `windows-pty`, `settings`, `transcripts`.
- Die Komponententests rendern per SSR mit `render.testutil.ts` und `vi.mock` für die API.

**Test-Gerüst:** `vitest.config.ts` (Vue-Plugin) und `render.testutil.ts` stammen wörtlich aus c660505 (Ticket 21). Die Coverage-Einstellung aus Ticket 19 (72bbbd8) liegt als Cherry-Pick darunter. Sonst ist an Vitest- und Paketdateien nichts geändert.

**Läufe:** `npm run check` grün (Exit 0; 1710 Unit-Tests, fallow nur berichtend). `npm run test:e2e` grün: fake 145 bestanden und 3 übersprungen, real 3, Sprache 1, Englisch 1. Kein Wiederholungslauf nötig.

**Risiken und nicht geprüft:**
- SSR zeigt nur den Stand vor `onMounted`. Die späteren Zustände (Plan geladen, eingerichtet, Fehler; Karten mit Übersicht; Nachrichten in der Leseansicht) prüfen die E2E-Tests, die SSR-Tests nicht. „Neuere Einrichtung“ und „Fehler, ohne dass etwas angelegt wurde“ prüft kein Test im Dialog; die Textwahl dafür ist von Hand nachvollzogen.
- CSS mit dem Markup verschoben, Selektoren und Werte unverändert: `TileSurface.vue`, `RecentCard.vue`, `PermissionModes.vue`, `TicketPreset.vue`, `SetupPlanList.vue`. `RecentCard.vue` hat eine eigene Kopie der kleinen Regel `.status-dot`, weil StartPage sie für „braucht dich“ weiter braucht (kein Dupe-Befund). Das überschneidet sich mit Ticket 17 (CSS-Dupes), das noch nicht gelandet ist.
- Kein Blick auf die laufende App außerhalb der E2E-Tests.

**Beim Zusammenführen mit Ticket 17 (a68956f):**
- `setup/SetupPlanList.vue` hatten beide Tickets angelegt. Es bleibt eine Komponente: die von Ticket 17 mit den `.plan`-Stilen, dazu `v-if="items.length"` aus Ticket 16. `SetupDialog.vue` ruft sie ohne eigenes `v-if` auf; `SetupParts.test.ts` gilt unverändert.
- `RecentCard.vue` nutzt `StartCardLabel.vue` (Name und Pfad) und den Kreis `.spinner` aus App.vue, beide aus Ticket 17; die eigenen Kopien sind entfernt. Die Kopie von `.status-dot` entfällt: StartPage gestaltet den Punkt in den Karten mit `.cards :deep(.status-dot)` in derselben Regel (eine Klasse spezifischer als vorher; keine Regel, die dagegen steht).
- `NewSessionDialog.vue`: Grundlage ist die Fassung von Ticket 17 mit `OrderedPair`; darin `TicketPreset`, `PermissionModes`, `summaryToggle` und der gemeinsame `v-if="changed"`-Block aus Ticket 16.
- Danach: `npm run check` Exit 0, `dupes` in `.vue` nur EnvironmentView ↔ BoardSummary, `dead-code` ohne Befund, keine der betroffenen Templates über zyklomatisch 20 oder kognitiv 15.
- Danach Merge von `feature/new-areas-codebase-quality-session-templates` (15d4c3c): Upstream baut den Dialog neu (Gruppen nach Zweck, Sprache der Dateien, Session-Wahl im Fuß). Der neue Dialog ist wieder zerlegt: `SetupLanguage`, `SetupPlanView`, `SetupPlanGroup`, `SetupPlanList` (jetzt mit Zeilen und Startvorlagen), `SetupPlanRow`; `SetupActions` nutzt `StartSessionToggle` mit neuem optionalem `disabled`. Markup per SSR gleich dem von Upstream; `npm run check` und `npm run test:e2e` grün. Die Stile sind gelesen, nicht per Bildschirmfoto verglichen; `:deep` und `.in-footer` sind teils eine Klasse spezifischer, ohne Gegenregel.

### Nachgeholt nach sessions/42 (2026-12-08)

Gemessen mit `node scripts/quality.mjs health --format json` nach dem Merge von `feature/new-areas-codebase-quality-session-templates` (Seitenleiste jetzt in `SidePanel.vue`):
- `EnvironmentView.vue` `<template>` 77/82 → 16/15. Neue Kindkomponenten, jede mit den Stilen ihres Markups: `EnvironmentHeader` (Kopfzeile, `focusToggle` per `defineExpose`), `EnvironmentStatusBar` (Fußzeile, abonniert den Git-Branch selbst), `OverviewTop` (Überschrift, Listen-Knöpfe, Hinweis zu `/bg`; `focusHeading`), `StatusCounts` (Zähler je Status), `NewSessionCard` (Karte „Neue Session“, liest die gemerkte Wahl selbst), `RasterNotice` (Fehler, Laden, leeres Raster), `TerminalHalf` (Rahmen, `stage` per `defineExpose`, Start im Terminal, Schritte samt Übergängen), `SecondHalf` (Datei, Terminal oder Leseansicht der zweiten Hälfte, genau eine Wurzel), `EnvironmentDialogs` (die modalen `<dialog>`), `OperationStack` (Stapel unten rechts). Im Skript dazu Computeds für Ausdrücke aus dem Template (`sessions`, `rasterSessions`, `overviewHidden`, `primaryPlacement`, `split`, `startRequestId`, …).
- `SessionSwitcher.vue` `<template>` 14/28 → 8/12: Helfer `shortcutStatus`, `openLabel`, `ariaCurrent`, Gruppen mit `key` und `heading`, Kindkomponente `SwitchRowEnd.vue` („Aktuell“/„Nebenan geöffnet“ oder Pfeil, ohne eigene Stile).
- Keine neue Funktion über den Schwellen; kein `fallow-ignore`, keine Ausnahme in `.fallowrc.jsonc`.

**Scope-Grenzen.** Wurzeln, auf die Regeln von EnvironmentView zielen (`.top`, `.fullscreen` mit `.half`/`.at-*`/`.current`/`.hidden`, die Kinder von `.content`), sind Wurzeln von Komponenten mit genau einer Wurzel und tragen den Scope von EnvironmentView weiter; diese Regeln bleiben dort. `EnvironmentDialogs` hat mehrere Wurzeln: Die `<dialog>`-Elemente verlieren damit den Scope von EnvironmentView und so `grid-area: 1 / 1` aus `.content > :not(.parking)`. Ein geschlossener Dialog ist `display: none`, ein offener liegt in der obersten Ebene; die Regel wirkt auf sie nicht. `SessionPicker`, `SplitDivider` und `EdgeDropZones` (keine Dialoge) bleiben direkt in EnvironmentView.

**Verhalten vorher festgehalten:** `EnvironmentView.test.ts` (8 Fälle: Laden, Linux-Kopf, Zähler und Kacheln, leeres Raster und Fehler, Vollbild mit Leiste, geteilte Hälften mit Aufbau und Teiler, Leseansicht mit Umbenennen, Vorschau mit Auswahl, Stapel unten rechts) und `SessionSwitcher.test.ts` (4 Fälle), beide gegen den alten Stand grün, danach unverändert grün. Die Klassen vergleicht der Test sortiert, weil ihre Reihenfolge davon abhängt, ob sie aus dem Template oder vom Aufrufer kommen. Zusätzlich das rohe SSR-HTML mit Scope-Attributen für zehn Zustände vorher und nachher verglichen: Markup gleich (bis auf die zufällige `--pulse-delay`); den Scope von EnvironmentView verloren nur Elemente, deren Regeln mitgewandert sind, und die Dialoge (siehe oben).

**Kleine Verschiebungen:** Git-Branch und gemerkte Wahl abonnieren jetzt die Kinder in ihrem `onMounted`, also kurz vor dem `onMounted` von EnvironmentView. `tests/lint/feste-texte.test.ts` führt die Ausnahme „Minimap“ jetzt bei `EnvironmentHeader.vue`.

**Läufe** (Stand nach dem zweiten Merge von upstream, 9548f3c): `npm run check` Exit 0 (2028 Tests bestanden, 14 übersprungen; fallow nur berichtend). `npm run test:e2e` Exit 0: fake 151 bestanden, 3 übersprungen; real 3; sprache 1; englisch 2. Kein Wiederholungslauf.

**Nicht geprüft:** kein Bildschirmfoto-Vergleich; SSR zeigt nur den Stand vor `onMounted`, das Anhängen der Terminals an `stage` prüfen die E2E-Tests. Über den Schwellen liegen weiter Befunde aus sessions/42, die nicht zu diesem Ticket gehören: `SessionTree.vue` `<template>` 35/78 und eine Pfeilfunktion 16/20, `src/main/sessions/started-from.ts` `matchStarts` 10/17.

### Nach dem Merge von PR20 (fb961bb)

Mit dem Session-Baum (sessions/42) und „Gestartet aus“ (sessions/43) kamen drei Befunde über den Schwellen dazu; aufgelöst im Commit „22: Session-Baum und matchStarts zerlegt“. Gemessen mit `node scripts/quality.mjs health --format json`, zyklomatisch/kognitiv:
- `SessionTree.vue` `<template>` 35/78 → 12/14 (gemessen mit `npx fallow health --max-cyclomatic 1 --max-cognitive 1`; die neuen Templates: `SessionTreeRow` 10/11, `SessionTreeTip` 5/3, `MarkedText` 3/4, `SessionTreeSearch` 2/1). Neue Kindkomponenten, jede mit den Stilen ihres Markups, Selektoren und Werte gleich: `SessionTreeSearch` (Suchfeld mit Kürzel; `v-model`, gibt jedes `keydown` weiter, `focus`/`select` per `defineExpose`), `SessionTreeRow` (das `<li role="treeitem">` mit Pfeil, Titel und Punkt, genau eine Wurzel; Name, Beschreibung, Klick, Kontextmenü, Maus und Fokus kommen als durchgereichte Attribute und Ereignisse von SessionTree; Klick auf den Ticket-Titel meldet `open-ticket`), `MarkedText` (Text mit `<mark>` für das Gesuchte, samt `mark`-Stilen), `SessionTreeTip` (Tooltip; `height()` per `defineExpose` für `keepTipOnScreen`). Im Skript dazu `failedHere`. Die Zeile mit dem Fehler (`.row-error`) bleibt in SessionTree, als Geschwister der Zeile.
- Pfeilfunktion im `watch` auf die Sessions (um Zeile 365) 16/20 → `carryRenamed` 7/6 und `dropStaleFailure` 5/4; die reinen Teile stehen als `renamedKeys` und `carriedKeys` in `session-tree.ts`, mit Tests.
- `src/main/sessions/started-from.ts` `matchStarts` 10/17 → darunter: `possibleMatches` sammelt die Paare in derselben Reihenfolge (startende Session, Start, Kandidat), `matchStarts` wählt je Kind den spätesten Start, bei Gleichstand den ersten.
- Keine neue Funktion über den Schwellen; kein `fallow-ignore`, keine Ausnahme in `.fallowrc.jsonc`. Neue reine CRAP-Befunde (`carryRenamed`, `dropStaleFailure`) gehören zu den CRAP-Tickets.

**Verhalten vorher festgehalten** (gegen den alten Stand grün, danach unverändert): `SessionTree.test.ts` (7 Fälle per SSR: Suchfeld und Kürzel unter Windows und macOS, Laden, leer, Fehler beim Laden, Baum mit Ticket, Sessions, „Ohne Ticket“ und „n beendet“ samt allen `aria-*`, `data-key`, `--depth`, Tabindex und Punkten, mehrere Tickets unter einem Feature) und in `started-from.test.ts` drei Fälle für `matchStarts` (Gleichstand und ohne Zeitpunkte, Antwort statt Aufruf, mehrere Kinder). Zusätzlich das rohe SSR-HTML mit Scope-Attributen für vier Zustände vorher und nachher verglichen: Markup gleich bis auf die Reihenfolge der Klassen an der Zeile. Neu dazu: `SessionTreeParts.test.ts` (Markierung in Session- und Ticket-Titel, Tooltip) und Tests für `renamedKeys`/`carriedKeys` in `session-tree.test.ts`.

**Nicht per SSR prüfbar** ist, was erst nach Ereignissen entsteht. `tests/e2e/session-baum.e2e.mjs` (Selektoren unverändert) prüft davon: Suche mit Treffer und `<mark>`, „Keine Session passt“, „Suche leeren“, Esc und Enter im Suchfeld, Pfeiltasten im Baum, Klick auf „n beendet“ und auf eine Session, Ticket-Überschrift. **Kein Test** prüft den Tooltip an der Zeile (Stelle, `height()`), das Kontextmenü des Baums, die Fehlerzeile „Erneut versuchen“ und den Klick auf den Ticket-Titel (`open-ticket`, `stopPropagation`). Diese laufen jetzt über die Grenze zu `SessionTreeRow`/`SessionTreeTip`: Klick, Kontextmenü, Maus und Fokus als durchgereichte Listener am `<li>` (dass `.prevent` am Komponenten-Listener als `withModifiers` übersetzt wird, ist mit `@vue/compiler-dom` nachgesehen), der Ticket-Titel als Ereignis `open-ticket`. Von Hand nachvollzogen, nicht in der laufenden App geprüft. Kein Bildschirmfoto-Vergleich.

**Läufe:** `npm run check` Exit 0 (2047 Tests bestanden, 14 übersprungen; fallow: dead-code und dupes ohne Befund, kein Befund über zyklomatisch 20 oder kognitiv 15). `npm run test:e2e` Exit 0: fake 151 bestanden, 3 übersprungen; real 3; sprache 1; englisch 2. Kein Wiederholungslauf.

**Nachgezogen (Tests für die vier Wege):** `tests/e2e/session-baum.e2e.mjs` prüft jetzt auch, in der laufenden App:
- Kontextmenü: Rechtsklick auf eine Session (Name „Aktionen für …“, Einträge), Esc gibt den Fokus an die Zeile zurück; Umschalt+F10 auf einer Überschrift, „Zuklappen“ und „Aufklappen“ aus dem Menü.
- Ticket: Klick auf den Ticket-Titel öffnet das Ticket im Board und klappt die Zeile nicht zu (`stopPropagation`); „Ticket öffnen“ im Menü der Überschrift und der Session.
- Tooltip: Titel, Hinweis, `aria-describedby`, Stelle neben der Zeile; ganz unten rückt er nach oben, 8 px vom Fensterrand (`height()`/`keepTipOnScreen`).
- Fehlerzeile: Klick auf eine Session ohne bekannten Ort zeigt Grund, `role="alert"` und `aria-describedby`; „Erneut versuchen“ lässt den Grund stehen und fokussiert die Zeile; kennt Minimap den Ort wieder, verschwindet er.

Läufe: `npm run check` Exit 0; `npm run test:e2e` Exit 0 (fake 155 bestanden, 3 übersprungen; real 3; sprache 1; englisch 2).
