# 35: Inhalte der Felder aus dem Register

**What to build:** Ein Feld zeigt seinen Inhalt über `ViewHost`; `LayoutPane.vue` importiert keinen Inhalt eines Bereichs mehr.

**Type:** task

**Blocked by:** 23, 26, 34

**Status:** ready-for-agent

Plan: [App-Rahmen als reine Hülle](../specs/app-rahmen-als-huelle.md) · Stufe 3 · Entscheidungen 19, 22, 36, 51, 58, 96, 102, 130, 131

**Anforderungen:** A2, A3, A6, A21

**Geteilte Dateien:** `components/frame/LayoutPane.vue`, `PaneActions.vue`, `MovePaneDialog.vue`, `frame/plugin-slots.ts`, `frame/tab-bar.ts`, `frame/pane-showing.ts`.

## Abnahmekriterien

- [ ] Jede Art von Feldinhalt ist eine Ansicht ihrer Erweiterung; `LayoutPane.vue` hat keinen der heute 8 Importe in Bereiche mehr. `StartingSessionPane.vue` liegt bei den Sessions.
  - Prüfung: standard · Importe von `LayoutPane.vue` in Bereiche: 0 · manual
- [ ] Was im Kopf eines Feldes zu einer Ansicht gehört, bringt die Ansicht mit: `PaneActions.vue` importiert `sessions/SplitSessionButton.vue` nicht mehr.
  - Prüfung: standard · Import entfällt; bestehende Tests des Teilens grün · test
- [ ] Bis Ticket 48 baut nur `EnvironmentTerminals.vue` Terminals und Shells auf; die Ansichten `terminal.session` und `terminal.shell` melden ihr nur den Platz.
  - Prüfung: critical · Komponententest: Session zugleich in Kachel, Feld und rechter Leiste ergibt eine Instanz · test
- [ ] `paneKinds` aus dem Manifest einer Nutzer-Erweiterung stehen als Ansichten mit `files` im Register.
  - Prüfung: standard · `user-pane-kinds.node.test.ts` unverändert grün · test
- [ ] Eine Ansicht mit `files` meldet der Vorschau einen der sechs Stände `loading`, `edit`, `readOnly`, `invalidAtStart`, `tooLarge` und `unavailable`; Kopf, Hinweis und Umschalter der Vorschau verhalten sich je Stand wie heute (Entscheidung 130).
  - Prüfung: standard · Komponententest je Stand; die bestehenden Tests der Vorschau unverändert grün · test
- [ ] Das Raster ist eine Ansicht der Sessions, keine Region.
  - Prüfung: standard · Der Rahmen importiert keine Datei des Rasters · manual
- [ ] Die App schreibt weiter die heutigen Namen der Feldarten; teilen, verschieben, schließen und ein gemerkter Stand verhalten sich wie vorher.
  - Prüfung: critical · Bestehende Tests der Anordnung grün; E2E `--affected` · test
- [ ] Gegenüber `main` ist keine `expect(`-Zeile und keine Eingabe eines Falls in bestehenden Tests entfernt oder geändert, in Unit-Tests und E2E; erlaubt sind Importpfade und Mocks der Listen.
  - Prüfung: standard · `git diff main -- tests` zeigt keine entfernte oder geänderte `expect(`-Zeile oder Eingabe · manual

## Comments

- 2026-12-24, geschnitten mit `slice-tickets` aus dem Plan „App-Rahmen als reine Hülle“.
- 2026-12-25, aus Ticket 13: `StartOverlay` und die vorab getippten Tasten zeichnet die Ansicht des Terminals selbst, nicht `LayoutPane.vue`. `unfinishedBuild` aus `frame/workspace-view.ts` zieht zu den Sessions, `SplitSessionButton.vue` kommt über `head` der Ansicht ([Importe ohne klare Stufe](../research/importe-ohne-stufe.md)).
- 2026-12-25, nachgezogen mit den Entscheidungen 95 bis 110 (dritte Prüfung, Ticket 15).
- 2026-12-25, nachgezogen mit den Entscheidungen 112 bis 118 (Nachprüfung, Ticket 15).
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Dateien mit eigener Ansicht zeigen weiter Kopf, Hinweise und Umschalter der Vorschau, samt Rückweg; bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Test: Quelltext und zurück, die Ansicht hat ihren Stand behalten.
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Ungespeichertes in Canvas und nativem Chat liegt heute in Composables der gezeigten Komponente. Bis ihr Bereich umzieht, fragen ihre alten Wächter weiter; bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Test (critical, ungespeicherte Arbeit): Feld, Tab dahinter und Fenster schließen fragen je einmal.
- 2026-12-25, vor dem Bau von Stufe 1 nachgelesen: Vorschau, Canvas und Ticketkopie melden dem Hauptprozess weiter ihre Feld-ID; bis zu einer anderen Entscheidung gilt das heutige Verhalten, A6. Test: zwei Felder, zwei verschiedene IDs.
- 2026-12-25, Entscheidung 130: Kriterium zum Stand einer Dateiansicht ergänzt.
- 2026-12-25, Entscheidung 131: Heißt die Dateiansicht einer Nutzer-Erweiterung wie ihre Seite, bekommt sie intern einen festen Zusatz; das Kriterium steht in Ticket 27.
