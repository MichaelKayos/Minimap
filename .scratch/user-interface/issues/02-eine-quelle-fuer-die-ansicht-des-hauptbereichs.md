# 02: Eine Quelle für die Ansicht des Hauptbereichs

**Früher:** `technik/136`

**What to build:** Was der Hauptbereich zeigt, hat keinen Besitzer: vier Refs in `stores/terminals.ts`, eine Vereinigung in `split-view.ts`, Zustand des Boards in `stores/workflow.ts` und ein lokaler Ref in `EnvironmentView.vue`. `use-view-history.ts` baut daraus eine `View` aus acht Feldern und stellt sie durch eine Folge von Store-Aufrufen wieder her. `stores/terminals.ts` ist mit 1 428 Zeilen und 81 abhängigen Dateien fallows erstes Umbauziel.

**Type:** task

**Status:** resolved

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 7. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 4.

## Entwurf

- Stellen: `stores/terminals.ts:117-124,319`, `split-view.ts`, `stores/workflow.ts:205-207`, `EnvironmentView.vue:78`, `use-view-history.ts:28-38,72-95`. Folgen: `followReading` und `followSecondReading` sind fast gleich (`terminals.ts:488,505`), `promoteContent` (`:400`) übersetzt zwischen zwei Formen, `activate` (`:418-432`) hält Invarianten von Hand.
- `View` aus `view-history.ts` wird die Quelle, mit einer reinen Funktion `next(view, event)` und Tests als Tabelle. Ein Store `view` hält sie; Zurück und Vor setzen sie direkt.
- `stores/terminals.ts` behält nur den Lebenszyklus der Terminals (`openIds`, Warteschlange fürs Anhängen, Aufbau). Hinweise, Dialoge und Zustand des Ziehens ziehen aus (eigene Tickets für Hinweise und Overlays).
- In Schritten: erst die reine Funktion mit Tests neben dem heutigen Stand, dann die Leser umstellen, dann die alten Refs entfernen.
- `stores/terminals.ts:321` hält DOM-Elemente in einem Store: in die Komponente.

## Abnahmekriterien

- [x] `use-view-history.ts` baut keine `View` mehr aus Feldern zusammen; Zurück und Vor setzen die `View`.
- [x] `next(view, event)` ist rein und hat eine Tabelle mit den Übergängen.
- [x] `stores/terminals.ts` hat unter 800 Zeilen und gibt weniger als 60 Mitglieder zurück (heute 105); Zahlen unter `## Comments`.
- [x] E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 7.
- 2026-12-09, umgesetzt auf `fund/technik-136`:
  - **Quelle:** `main-view.ts` mit der reinen Funktion `next(view, event)` und Lesern (`primaryOf`, `secondOf`, `splitOf` …); Tabelle der Übergänge in `tests/unit/renderer/src/main-view.test.ts`. `stores/view.ts` hält die `View` (dazu Teiler, Hover); `View` kennt jetzt auch `starting`, der Verlauf nicht (`historyView`). `use-view-history.ts` liest `historyView(view)` und setzt beim Zurück und Vor die `View` mit `view.set`; `ViewState`/`viewOf` sind weg. Board und Listen sind keine eigenen Refs mehr (`workflow.view` und `list` in `EnvironmentView.vue` lesen den Store). In `split-view.ts` bleiben nur Typen und Teiler-Rechnung; `split-view.test.ts` ist in `stores/view.test.ts` aufgegangen.
  - **Zahlen `stores/terminals.ts`:** 1 428 → 645 Zeilen, 105 → 40 zurückgegebene Mitglieder.
  - **Neue Stores:** `notices.ts` (Hinweise, Stopp mit Rückgängig), `dialogs.ts` (Dialog, Umbenennen, Suche, Stopp-Frage, Datei-Session; `TicketLink`/`DialogPreset` stehen jetzt hier), `drag.ts` (Ziehen, Auswahl am Rand), `entry-menu.ts` (Einfügen, Kontextmenü des Baums), `session-menu.ts` (Kontextmenü der Session, Beenden), `leave-guards.ts` (Rückfrage vor dem Verlassen), `new-session.ts` (Start neuer Sessions).
  - **Abweichungen vom Entwurf:** (1) Auch der Start neuer Sessions (`new-session.ts`) und die Rückfrage vor dem Verlassen (`leave-guards.ts`) sind ausgezogen, sonst wäre `terminals.ts` nicht unter 800 Zeilen gekommen; den Aufbau (`newSession`, `builds`) hält weiter `terminals.ts`. (2) Die Plätze der Kacheln (`setTileSlot`) hält `EnvironmentView.vue`, `SessionTile.vue` meldet sie per Event `slot`. (3) `followReading` und `followSecondReading` sind eine Funktion (`followReading(half, …)`), `promoteContent` entfällt (`close` im Reducer). (4) Zurück und Vor öffnen eine Session jetzt nach ihrem heutigen Ort als Leseansicht oder Terminal (`reading` aus `isReadOnly`), statt die alte Folge von Store-Aufrufen nachzuspielen. Nicht in der laufenden App geprüft.
  - **Prüfung:** `VITEST_MAX_WORKERS=1 npm run check` grün, auch nach dem Rebase auf `feature/fundament` (c435d92, architecture/52): 423 Dateien, 4 569 Tests, fallow dead-code/cycles/boundaries ohne Befund.
  - **`npm run quality:change -- --base feature/fundament`:** scheitert mit 2 als neu gezählten Befunden, beide in `TerminalPane.vue` an unverändertem Code: die anonymen Funktionen `calm` (`:320`) und der Pfeil in `onMounted` (`:468`), je CRAP 30 (Komplexität 5, ohne Unit-Test). Ursache ist die Verschiebung um 8 Zeilen durch die neuen Store-Imports: fallow ordnet anonyme Funktionen über die Zeile zu. Probe: Mit den Imports in einer Zeile fällt einer der beiden weg. Sonst 0 neue Befunde (dead code, Duplikate, Styling 0; 25 Komplexitätsbefunde geerbt). Neue Befunde aus dem Umzug (`startInBackground`, `confirmNewSession`, `showProgress` in `new-session.ts`, `followReading`, der Fokus-Watch der Listen in `EnvironmentView.vue`) sind durch Tests (`stores/new-session.test.ts`, `EnvironmentView.test.ts`) und das Aufteilen von `followReading` behoben.
  - **E2E** (Stufe `fake`) nicht gelaufen: läuft beim Koordinator je Welle. Darum bleibt das Kriterium offen und das Ticket ohne `stage: verify`.
  - **Berührt andere Tickets:** 03 (Overlays): Die Dialoge stehen jetzt in `stores/dialogs.ts`; `openSearch` fragt dort weiter `document.querySelector('dialog:modal')`. 04 (Hinweise): Die Hinweise stehen in `stores/notices.ts`; der Textvergleich auf `linkFailed` in `stores/workflow.ts` ist unverändert.
- 2026-12-09, Review: Alle Kriterien gehalten, erledigt. Geprüft am Code von df0c62e: `use-view-history.ts` liest `historyView(shown.view)` und setzt bei Zurück und Vor die `View` mit `view.set`, `ViewState`/`viewOf` sind weg; `next` in `main-view.ts` ist rein, Tabelle in `main-view.test.ts`. Die Ansicht hat eine Quelle (`stores/view.ts`): `workflow.view` und `list` in `EnvironmentView.vue` sind `computed` daraus, keine Komponente liest die alten Felder noch über `terminals`; Komponenten schreiben nur über Stores. `stores/terminals.ts`: 645 Zeilen, 40 zurückgegebene Mitglieder (vorher 105), selbst nachgezählt. Die 42 berührten Testdateien grün (521 Tests). Mutationsprobe: `close` der ersten Hälfte in `next` gebrochen → `main-view.test.ts` rot; `list` im Store auf `undefined` → `view.test.ts` und `EnvironmentView.test.ts` rot; zurückgesetzt. `npm run quality:change -- --base df0c62e~1` grün (Exit 0); die Änderungen in `TerminalPane.vue` sind nur Imports und umbenannte Store-Zugriffe, keine neue Komplexität. Tests aus `split-view.test.ts` stehen in `stores/view.test.ts` und der Tabelle; keine neuen eslint-disable, fallow-ignore oder Unterdrückungen. E2E: Lauf des Koordinators am Ende von Welle 2 bei 5b1443a (enthält df0c62e) grün, Stufe `fake` 100 bestanden, 6 übersprungen (Linux).
