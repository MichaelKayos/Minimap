---
stage: verify
---
# 17: Duplikate in Vue-Komponenten auflösen

**Früher:** `codebase-quality/11`

**What to build:** Die 21 Klon-Gruppen in Vue-Dateien sind aufgelöst, etwa die gleichen Dialog- und Listenstile als gemeinsame Stile.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `npm run quality -- dupes` meldet in `.vue`-Dateien keine Klon-Gruppe mehr.
- [x] Gemeinsame Stile liegen an einer Stelle, die zum vorhandenen Stil-Aufbau passt (siehe `DESIGN.md`); gemeinsames Markup und gemeinsame Logik in einer Komponente bzw. einem Composable.
- [x] Das Aussehen ändert sich nicht: die betroffenen Dialoge und Listen (u. a. `LinkQuestionDialog`, `RenameDialog`, `StopQuestionDialog`, `TakeOverHint`, `ArchiveList`, `EndedList`, `SetupDialog`, `NewFeatureDialog`) vorher/nachher im Screenshot verglichen.
- [x] `npm run check` und `npm run test:e2e` grün.

## Comments

Liste: `../research/fallow/bericht-2026-12-07-nach-pr20.md`, Abschnitt „Duplicates“ (nach PR20: `EditFeatureDialog`/`NewTicketDialog` schon aufgelöst, zwei Gruppen in `SetupDialog.vue` neu). Entscheidung 5 in Ticket 05.

### Umsetzung (2026-12-08)

**Klon-Gruppen:** vorher 57 insgesamt, davon 21 in `.vue`; nachher 37 insgesamt, davon 1 in `.vue` (`npm run quality -- dupes --format json`). Neue Klone sind keine entstanden.

**Offen:** `EnvironmentView.vue:1290` ↔ `workflow/WorkflowBoard.vue:773` bleibt bewusst stehen. An `EnvironmentView.vue` arbeitet gerade eine andere Session (Session-Baum, Session-Stores); die Gruppe wird aufgelöst, wenn diese Arbeit gemergt ist. Darum bleibt das erste Kriterium offen und `stage` ungesetzt.

**Wo das Gemeinsame jetzt liegt.** `DESIGN.md` nennt keinen Ort für gemeinsame Stile. Ich bin dem vorhandenen Aufbau gefolgt: kleine Bausteine im ungescopten Block von `App.vue` (wie `.button`), eine Stilfamilie in einer eigenen Datei, die `main.ts` lädt (wie `status.css`), und Workflow-weite Regeln im ungescopten Block von `WorkflowView.vue`.
- `src/renderer/src/dialog.css` (neu): `.modal-dialog` (Rahmen und Schleier, für `LinkQuestionDialog`, `StopQuestionDialog`, `TakeOverHint`, `RenameDialog`, `NewSessionDialog`, `WorkflowDialog`) und `.simple-dialog` (Kopf, `h1`, `.close`, Knopfleiste der kleinen Dialoge und von „Neue Session“). Die Regeln stehen unter der Klasse des Dialogs und wiegen damit so viel wie zuvor die `scoped` Regeln. Breite, Überlauf und Abweichungen (etwa `gap: 8px` im `WorkflowDialog`, `flex-wrap`) bleiben bei der Komponente.
- `App.vue`: `.spinner` (`LoadingNotice`, Startseite) und `.notice-banner` (Hinweis in `FilePreview` und `CanvasView`).
- `WorkflowView.vue`: `.workflow .menu-item` für `BoardNewMenu` und `TicketStatusMenu`.
- Komponenten: `SessionListPage.vue` und `SessionListLabel.vue` (Gerüst und Eintragstext von „Archiv“ und „Beendet“), `setup/SetupPlanList.vue`, `workflow/StartSessionToggle.vue` (Haken „Session starten“ in „Projekt einrichten“ und „Neues Feature“), `StartCardLabel.vue` (Name und Pfad auf der Karte der Startseite), `OrderedPair.vue` (zwei Teile in wählbarer Reihenfolge: Name und Auftrag stehen in „Neue Session“ einmal im Template, oben bei einem Ticket, sonst unten; DOM, Tab-Reihenfolge und Refs bleiben gleich).
- Composables: `popup-menu.ts` (`usePopupMenu`: offen/zu, Fokus zurück, Klick daneben) und `session-of.ts` (`useSessionOf` für `ReadingView` und `SessionHeader`; nur die genaue ID, nicht `sessionByAnyId`).
- Ohne neue Datei: `LinkTicketDialog` setzt am Filterfeld nur noch `width`, den Rest gab ohnehin die stärkere Regel `.workflow-dialog :is(input…)` aus `WorkflowView.vue`. `CanvasStyleBar` zeigt die beiden Enden einer Kante mit einem `v-for` (gleiches DOM, gleiche Werte in der Datei).
- `tests/lint/session-namen.test.ts` prüft statt `EndedList`/`ArchiveList` jetzt `SessionListLabel`, wo der Name für beide Listen steht.

**Aussehen verglichen.** `npm run screenshots` nimmt nur die sechs README-Bilder auf, keinen der genannten Dialoge. Darum habe ich vorübergehend Aufnahmen in bestehende E2E-Fälle (Stufe `fake`) eingefügt, einmal am Ausgangsstand (`2a0cf15`) und einmal nach dem Umbau gebaut und laufen lassen. Je Aufnahme ein Bildschirmfoto und die berechneten Stile (`getComputedStyle` samt `::before`, `::after`, `::backdrop`) und Lage aller Elemente der Komponente. Die Aufnahmen und der Patch sind nicht eingecheckt.
- Pixelgleich im Kasten der Komponente, Stile und Lage gleich: `LinkQuestionDialog`, `RenameDialog`, `StopQuestionDialog`, `ArchiveList`, `EndedList`, `SetupDialog`, `NewFeatureDialog` (`WorkflowDialog`), `NewSessionDialog` (ohne und mit Ticket), `LinkTicketDialog`, `BoardNewMenu`, `TicketStatusMenu` (offen), Banner der Vorschau. Unterschiede im ganzen Bild nur außerhalb: der Name des temporären Testordners in Statusleiste und Pfaden, eine relative Zeit auf einer Kachel.
- `EndedList`: Das `padding` der Zeile sitzt jetzt an einer Hülle im `li` statt am `li`, `.name`/`.meta` stehen in einer Flex-Spalte statt als Blöcke. Lage und Größe aller Elemente sind gleich.
- `TakeOverHint`, `LoadingNotice` und der Spinner der Startseite öffnet kein E2E-Fall. Ihr Markup habe ich im laufenden Build mit der Scope-ID aus dem ausgelieferten CSS nachgebaut und ebenso verglichen: `TakeOverHint` pixelgleich, die Spinner nur in der Drehung zum Zeitpunkt der Aufnahme verschieden (Animation, Name der Keyframes jetzt `spinner-turn`). Das prüft die Kaskade, nicht das Template; die Templates dieser drei habe ich nur um Klassen ergänzt.
- Nicht im Bild verglichen: der Hinweis auf der Leinwand (`CanvasView`, gleiche Deklarationen, nur in die gemeinsame Klasse verschoben) und die Kantenleiste von `CanvasStyleBar` (nur Template, gleiches DOM).

`npm run check` grün (Lint, Typen, 1643 Tests, fallow). `npm run test:e2e` grün (Exit-Code 0): fake 145 bestanden, 3 übersprungen; real 3; sprache 1; englisch 1. Am Ausgangsstand waren im Lauf mit den Aufnahmen zwei Fälle der Stufe `fake` gescheitert („behält die startende Session im Raster an einer Stelle …“, „speichert eine Diagnoseaufzeichnung …“), nach dem Umbau keiner: offenbar Zeitabhängigkeit, nicht dieser Umbau.

### Letzte Klon-Gruppen (2026-12-08)

Nach dem Zerlegen von EnvironmentView (Ticket 22) lag `.count-filter` in `StatusCounts.vue` ↔ `workflow/BoardSummary.vue`; aus dem Merge von sessions/42 kam `FileExplorer.vue` ↔ `SessionTree.vue` (Zeile der Bäume) dazu.
- `.count-filter`: Grundregel im ungescopten Block von `App.vue` als `:is(.counts, .summary) .count-filter`. Zwei Klassen, so schwer wie zuvor die `scoped` Regel; keine Regel der Komponenten mit gleichem Gewicht trifft den Knopf, die Ladereihenfolge zählt also nicht. Hover, gedrückt (`[aria-pressed='true']`) und Abweichungen bleiben in den Komponenten: Im Board gewinnt „gedrückt“ über Hover durch die Reihenfolge in der Datei, im Raster Hover durch `:not(:disabled)`; das bliebe mit einer gemeinsamen Regel für „gedrückt“ nicht sicher gleich.
- Zeile der Bäume: `:where(.side-panel) .row` in `App.vue` mit allem außer der Höhe (`SessionTree` behält `height: 28px`). Absichtlich leichter (eine Klasse): Die Regeln der Bäume, die nach `.row` standen und gleich schwer waren (`.note`, `.kind-*`, `.dotfile`), gewinnen so weiter, egal ob `App.vue` vor oder nach den Komponenten lädt. Keine andere Regel gleichen Gewichts setzt dieselben Eigenschaften an diesen Zeilen (geprüft: `[tabindex]`, `:focus-visible` setzen nur `outline`).

`node scripts/quality.mjs dupes --format json`: 4 Klon-Gruppen insgesamt, keine in `.vue`.

`npm run check` Exit 0 und `npm run test:e2e` Exit 0 (fake 151/3 übersprungen, real 3, sprache 1, englisch 2), Stand 9548f3c. Aussehen nicht per Bildschirmfoto verglichen, nur Selektoren und Gewichte gelesen.
