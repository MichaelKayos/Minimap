# 42: Explorer und Dateisuche als Komponenten prüfen

**Früher:** `testing/88`, davor `codebase-quality/45`

**What to build:** `FileExplorer.vue` und `FileSearch.vue` haben Komponententests; von den Explorer- und Suchfällen bleiben ein Lösch-, ein Dialog- und ein Suchfall im Smoke.

**Type:** task

**Blocked by:** testing/83, 41

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `FileExplorer.test.ts`: „Alle zuklappen“ (646), Ziehen-Hinweis und Fußleiste (676), Klick- und Mehrfachauswahl mit Umschalt und Strg, Entf, Cursor nach dem Löschen (722), markierte Dateien in Baumreihenfolge an „Neue Session mit Datei…“ (5098), versteckte Einträge mit Tooltip (6486), „Ordner ist leer“ (7028).
- [x] `FileSearch.test.ts`: Lupe fokussiert, Enter öffnet (6474), Pfeile und „Keine Datei passt.“ (6516), Esc schließt nur die Suche, Klick auf den Hinweis behält den Fokus (6543), die Markierung ruft `scrollIntoView` (6577).
- [ ] `EnvironmentView.test.ts` prüft den Text von `.empty-raster` („Ordner ist leer“, Fall 7028) mit `toBe(<Katalogtext>)` statt nur `not.toBe('')`.
  - Prüfung: standard · Der Test schlägt bei geändertem Katalogtext fehl · manual
- [x] `npm run check` grün.

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Das echte Ziehen aus dem Baum bleibt in den Smoke-Fällen 1015 und 4886.

### Umsetzung (2026-12-08)

**Herausgezogen** (Verhalten, Texte, Klassen und DOM unverändert):

- `FileExplorer.vue` nach `src/renderer/src/explorer-view.ts` (neu): Fenster der gezeichneten Zeilen (`firstRendered`, `renderedCount`, `cursorRowIndex`), `revealScrollTop`, Tooltip (`rowTitle`, `isHiddenPath`), Klickregeln (`clickOutcome`: Strg/Cmd, Umschalt, Anker), Löschen- und Menüziele (`deleteTargets`, `menuTargets`), `isHighlighted`, `stillShown`, `anchorWhenExtending`, Ziehen-Hinweis (`dragHintDue`, `rememberDragHint`).
- `FileExplorer.vue` nach `src/renderer/src/explorer-navigation.ts` (erweitert, Ticket 41): `isDeleteKey`, `isMoveKey`, `rightTarget`, `leftTarget`, `scrollTopToShow`.
- `FileSearch.vue` nach `src/renderer/src/search/file-search-logic.ts` (neu): `nameParts`, `folderLabel`, `highlightedIndex`, `steppedChoice`, `scrollKey`, `searchKey`, `enterOutcome`, `pendingEnterAfter`, `searchHint`.
- `FolderSearch.vue` nach `src/renderer/src/search/folder-search-logic.ts` (neu): `steppedHighlight`, `isListOpen`, `fieldText`, `resolution`, `hitsNote`.
- `FileGlyph.vue` hatte keine Logik (`file-icon.ts` besteht).

**Tests:** Unit 101 (`explorer-view.test.ts` 32, `explorer-navigation.test.ts` 22 davon 13 neu, `file-search-logic.test.ts` 28, `folder-search-logic.test.ts` 7, dazu das bestehende `file-index.test.ts`); Komponenten 78 (`FileExplorer.test.ts` 37, `FileSearch.test.ts` 23, `FolderSearch.test.ts` 15, `FileGlyph.test.ts` 3). Der Arbeits-Thread der Suche ist im Test ein Fake, der nur Nachrichten aufzeichnet und auf Zuruf antwortet.

**E2E-Fälle (Titel, Zeile in `tests/e2e/minimap.e2e.mjs`; entfernt hat sie noch niemand, Ticket 50):**

- 676 „springt im Baum per Tippen …“: ganz abgedeckt (Tippsuche, Bild auf/ab, Fußleiste, Hinweis weg nach `dragstart` samt `localStorage`, Reihenfolge Kopf/Baum/Fußleiste im DOM). Löschbar. Das echte Ziehen bleibt in den Smoke-Fällen 1015 und 4886.
- 5098 „nimmt bei ‚Neue Session mit Datei…‘ alle markierten Dateien …“ (4923): Auswahl, Baumreihenfolge, Ordner fällt weg, Menüanfrage („Neue Session mit 2 Dateien…“ ist `newSessionFiles: 2` an den Hauptprozess) und `fileSession` des Stores sind abgedeckt. Nicht abgedeckt: der Text im Vorlagen-Dialog („Mit 2 Dateien.“, Platzhalter `{{datei}}`, Prompt im Dialog) gehört zu `TemplatePicker`/`NewSessionDialog` und müsste dort getestet werden, bevor der Fall fällt.
- 6486 „graut einen versteckten Ordner …“ (6152): abgedeckt, mit Klasse `dotfile` und Tooltip statt Farbvergleich. Löschbar.
- 7028 „sagt in einem leeren Ordner den nächsten Schritt …“ (6693): „Ordner ist leer“ und „Ordner nicht lesbar“ abgedeckt; der Text `.empty-raster` gehört zu `EnvironmentView` und ist hier nicht abgedeckt. Fall löschbar erst, wenn dafür ein Test besteht.
- 6516 „findet auch in .git und node_modules …“ (6173): Ordnerhinweis bei gleichen Namen, Pfeil und Enter, „Keine Datei passt.“, Kürzel `Ctrl+P`/`Cmd+P` im Knopf abgedeckt; `.git`/`node_modules` und „Inhalt zählt nicht“ in `file-index.test.ts`. Nicht abgedeckt: das Menükürzel `Control+P` (Hauptprozess). Löschbar.
- 6543 „schließt mit Esc nur die Suche“ (6200): abgedeckt (`stopPropagation`, Hinweis „Esc schließen“, `mousedown` auf den Hinweis wird verhindert, der Fokus bleibt im Feld). Löschbar.
- 6577 „hält die Markierung in der Trefferliste sichtbar“ (6243): abgedeckt als `scrollIntoView({ block: 'nearest' })` auf der markierten Zeile bei Pfeil, neuer Eingabe und neuen Treffern; ob die Zeile im Layout sichtbar ist, prüft nur ein Browser. Löschbar (so verlangt es das Ticket).
- 646 „aktualisiert den Explorer und öffnet den Dialog …“: „Alle zuklappen“ abgedeckt. Bleibt gekürzt: Datei entsteht auf der Platte (Hauptprozess, `watch.test.ts`) und Dialog „Neue Session“ (Ticket 47).
- 722 „löscht über ‚Löschen …‘ im Menü und eine Mehrfachauswahl mit Entf …“ (Titel am Zeilenanfang 722): Umschalt-Klick, Umschalt+Pfeil, Strg-Klick, Esc, Entf mit Zielen in Baumreihenfolge, Cmd+Rücktaste auf macOS, Cursor nach dem Löschen und das Leeren der Auswahl abgedeckt. Bleibt gekürzt: der echte Papierkorb und der Dialogtext (`deleting.test.ts`, `AskDialog.test.ts`).
- 6474 „öffnet mit der Lupe, zeigt bei Enter die Datei …“ (6140): Lupe öffnet die Suche, Feld fokussiert, Enter öffnet den Treffer abgedeckt. Bleibt gekürzt: Kopfzeile und Scrollen des Baums zur Datei (`waitForMarkedRow`).

**Offen:** die E2E-Kriterien und `npm run check` (Koordinator). Keine Änderung außerhalb der Dateien dieses Tickets; `stores/terminals.ts` blieb unverändert.

- E2E entfernt (Koordinator, 2026-12-08): „springt im Baum per Tippen, hat „Ordner wechseln“ unten und den Hinweis aufs Ziehen bis zum ersten Ziehen (dateien/23)“; „graut einen versteckten Ordner und die Einträge darin aus“; „findet auch in .git und node_modules und zeigt den Pfad nur bei gleichen Namen“; „schließt mit Esc nur die Suche“; „hält die Markierung in der Trefferliste sichtbar“. Kriterium bleibt offen. Es bleiben: „nimmt bei „Neue Session mit Datei…“ alle markierten Dateien in Baumreihenfolge mit (session-templates/10)“ (5098; Text im Vorlagen-Dialog „Mit 2 Dateien.“ und Platzhalter `{datei}` gehören zu `TemplatePicker`/`NewSessionDialog` und sind dort nicht getestet) und „sagt in einem leeren Ordner den nächsten Schritt, auch im Explorer“ (7028; `.empty-raster` ist in `EnvironmentView.test.ts` nur `not.toBe('')`, vorher den Katalogtext mit `toBe` prüfen; der Fall erzeugt `assetShot('ordner-leer')`). 646, 722, 6474 kürzt Ticket testing/56.

- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): Komponententests erledigt, E2E-Kriterium überholt, ein kleiner Rest bleibt. Empfehlung: **umschreiben** (Rest siehe unten), danach schließen.
  - Erledigt: `tests/unit/renderer/src/components/explorer/FileExplorer.test.ts` und `components/search/FileSearch.test.ts`, `FolderSearch.test.ts` bestehen. Die E2E-Fälle 676, 6486, 6516, 6543, 6577 fehlen in der Suite. 5098 (mehrere Dateien an „Neue Session mit Datei…“) ist nach testing/42 (Zeile 12-d) Unit-Sache plus Journey `tests/e2e/jobs/05-agenten-kontext-geben/neue-session-mit-datei.e2e.mjs`; der Text für mehrere Dateien steht in `components/workflow/TemplatePicker.test.ts` („spricht bei mehreren Dateien von Dateien“). 646 („Alle zuklappen“, Datei entsteht auf der Platte) geht in `04-…/datei-ansehen.e2e.mjs` („neue Dateien erscheinen von selbst“) und `SidePanel.test.ts` auf, 722 in `04-…/dateien-loeschen.e2e.mjs`, 6474 in `tests/e2e/jobs/10-etwas-finden/datei-nach-namen-oeffnen.e2e.mjs` (Schritte Enter, „Der Baum zeigt die Datei markiert, ganz zu sehen“). Die Box „entfernt“ ist damit durch Journeys überholt (ADR 0022).
  - Rest (7028, „leerer Ordner“): `tests/unit/renderer/src/components/frame/EnvironmentView.test.ts` prüft `.empty-raster` weiter nur mit `not.toBe('')` (Zeile um 243); `EnvironmentView.ssr.test.ts` prüft Gerüst und `/bg`, nicht den Wortlaut. testing/43 (Zeile 21-d) hat das hingenommen und das Bild `ordner-leer` gestrichen. Umgeschrieben: „In `EnvironmentView.test.ts` den Text von `.empty-raster` mit `toBe(<Katalogtext>)` prüfen.“ Ein Test, keine neue Infrastruktur.
- 2026-12-18, Nutzer (über testarchitektur/74): Umgeschrieben wie empfohlen: Das E2E-Kriterium ist durch Journeys unter `tests/e2e/jobs/` erledigt (ADR 0022); offen bleibt ein Test (`.empty-raster`-Text), danach schließen.
