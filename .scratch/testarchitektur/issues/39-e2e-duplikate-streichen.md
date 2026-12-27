# 39: E2E-Fälle streichen, die Unit-Tests schon ganz prüfen

**Früher:** `testing/84`, davor `codebase-quality/41`

**What to build:** Die 14 E2E-Fälle, deren Verhalten vorhandene Vitest-Tests nach der Erkundung ohne Rest prüfen, sind aus `tests/e2e/minimap.e2e.mjs` entfernt.

**Type:** task

**Status:** resolved

## Abnahmekriterien

- [x] Für jeden Fall ist der genannte Unit-Test gegen jede Assertion des E2E-Falls gelesen; was nicht gedeckt ist, bekommt einen Unit-Test, oder der Fall bleibt (mit Grund unter `## Comments`).
- [ ] Entfernt (Zeile am Stand `58c9055`, Unit-Test):
  - [ ] 2206 Git-Branch in der Statusleiste (`src/main/git/branch.test.ts`, `branch-watch.test.ts`)
  - [x] 3323 startende Session bleibt an einer Stelle (`src/renderer/src/raster-tiles.test.ts`)
  - [x] 3726 Fehler des Hauptprozesses ins Protokoll (`src/main/logger.test.ts`)
  - [x] 4298 BOM, Zeilenenden, fehlender Zeilenumbruch (`src/main/explorer/save.test.ts`, `preview/edit-model.test.ts`)
  - [x] 4662 Speichern fragt bei geänderter Datei (`preview/edit-model.test.ts`, `save.test.ts`)
  - [x] 4686 eigenes Speichern löst keinen Hinweis aus (`preview/edit-model.test.ts`)
  - [x] 4702 Datei verschwindet, Speichern legt neu an (`preview/edit-model.test.ts`, `save.test.ts`)
  - [x] 4719 Änderungen bleiben, wenn die Datei zu groß wird (`preview/edit-model.test.ts`, `preview.test.ts`)
  - [x] 4786 Automatisch speichern pausiert bei Änderung von außen (`preview/auto-saver.test.ts`)
  - [x] 5018 Menü fügt nichts ein, wenn das Terminal nicht bedienbar ist (`insert-target.test.ts`, `attach-outcome.test.ts`)
  - [x] 5628 ✕ schließt eine Hälfte (`split-view.test.ts`)
  - [x] 5889 Kontextmenü „Daneben öffnen“, Reihenfolge, Ausgrauung (`src/main/explorer/entry-menu.test.ts`)
  - [x] 6206 Herkunft in Kachel, Kopfzeile, Auswahl (`status.test.ts`, `jsonl-reader.test.ts`)
  - [x] 6455 Projektname vor `node_modules` (`search/file-index.test.ts`)
- [x] Hilfen, die nur diese Fälle nutzten, sind mit entfernt; `docs/electron-testing.md` („Was die Suite prüft“) ist nachgeführt.
- [x] `npm run test:e2e` grün; die Laufzeit der Stufe `fake` vorher und nachher ist notiert (erwartet knapp 2 Minuten weniger).

## Comments

Aus `../research/tests/e2e-zu-unit-2026-12-08.md`. Braucht keine neue Infrastruktur. Die 14 sind Kandidaten: Gelesen wurde in der Erkundung nur ein Teil der Unit-Tests (`edit-model.test.ts`, `raster-tiles.test.ts`, `branch.test.ts`); bei 5628 (✕-Klick) und 5889 (Ordner melden `canOpenBeside: false`) bleibt ein kleiner Rest, den der Split-Smoke beziehungsweise ein Store-Test abdeckt. Die elf übrigen Duplikate der Erkundung haben einen kleinen Rest und fallen mit ihrem Bereichsticket weg. Zeilen verschieben sich; die Titel stehen im Bericht.

**Umsetzung (2026-12-08):** 12 der 14 Fälle sind entfernt, 2206 und 4786 bleiben (Gründe unten). Darum ist „Entfernt“ nicht ganz abgehakt und das Ticket bleibt in seiner Spalte; die Entscheidung, ob die beiden bleiben oder mit Ticket 40/43 (Komponententests) fallen, liegt bei der Prüfung.

Gelesen je Fall, Assertion für Assertion. Neue oder erweiterte Unit-Tests für die Reste:

- 4298: `save.test.ts` „behält BOM, CRLF und den fehlenden Zeilenumbruch zusammen“ mit den Bytes des E2E-Falls; prüft auch, dass die Vorschau den Text ohne BOM liefert (Editor zeigt `eins
zwei`). Vorher waren BOM und CRLF nur getrennt geprüft.
- 4662: `edit-model.test.ts` „fragt auch mit offenem Hinweis nach“: Speichern bei stehendem Hinweis, „Abbrechen“ lässt Hinweis und `*`, „Überschreiben“ nimmt beide. Bisher speicherte jeder Test ohne Hinweis oder erst nach `keep()`. Dazu `stores/editing.test.ts` (neu): `askOverwrite` nennt die Datei, bietet „Überschreiben“/„Abbrechen“ und gibt nur bei „Überschreiben“ `true`.
- 4702: `edit-model.test.ts` „legt eine gelöschte Datei auch ohne Wahl im Hinweis beim Speichern neu an“ (Speichern ohne `keep()`, kein Nachfragen, Hinweis weg).
- 5018: `terminals.test.ts` „fügt beim Wählen nichts ein, wenn das Terminal inzwischen keine Eingaben mehr annimmt“: Menü mit `canInsert: true`, dann endet attach (`clearInsertable`), die Wahl fügt nichts ein; mit Terminal fügt sie `@README.md ` ein.
- 5889: `terminals.test.ts` „reicht „Daneben öffnen“ wie angegeben durch …“: `canOpenBeside` geht unverändert an den Hauptprozess, eine Wahl aus einem älteren Menü zählt nicht, die Wahl öffnet die Datei rechts. Reihenfolge der Einträge beider Menüs prüft `entry-menu.test.ts` schon.
- 6206: Die zweite Zeile im Umschalter („VS Code · claude-sonnet-5-5“) stand als Logik in `SessionSwitcher.vue`; sie ist als `switcherDetail` nach `status.ts` gezogen und in `status.test.ts` geprüft. Wort, Symbol und Tooltip der Herkunft prüft `status.test.ts` schon, den `entrypoint` `jsonl-reader.test.ts`. Dass die Herkunft aus dem Transkript in der Session-Liste ankommt (`sessionsOf`), prüft jetzt `sessions/read-model.test.ts` (`origin: 'app'` aus der Beispieldatei); kein übriger E2E-Fall zeigt eine bekannte Herkunft mehr.

Ohne neuen Test gedeckt: 3323 (`raster-tiles.test.ts`), 3726 (`logger.test.ts`, `logUncaught`), 4686 (`edit-model.test.ts` „Speichern“, `save.test.ts` gleicher Hash wie Neulesen), 4719 (`edit-model.test.ts` „zu groß“, `preview.test.ts` kürzt ab 1 MB), 5628 (`split-view.test.ts`), 6455 (`file-index.test.ts`).

Bleibende Verdrahtung ohne eigene Prüfung (bewusst hingenommen, keine Logik): `:key="tile.key"` im Raster (3323; die startende Kachel selbst zeigt noch der Fall „zeigt den Start in einem Rahmen“), der Aufruf `logUncaught()` in `compose.ts` (3726; `main.log` selbst prüft der Fall Feinschliff 19), die Texte der Hinweise „gelöscht oder umbenannt“ und „kein bearbeitbarer Text mehr“ in `FilePreview.vue` (Hinweis mit Wahl prüft weiter „lässt mit * die Wahl“), `row.kind === 'file'` bzw. `false` als `canOpenBeside` in `FileExplorer.vue`/`FilePreview.vue` und das Halbieren im DOM (5889; Ziehen an den Rand prüfen die Split-Fälle), die Bindungen von `originWord`/`originTitle`/`originIcon` in Kachel, Kopfzeile und Popup (6206; „–“ ohne Herkunft prüft weiter sessions/40). ✕ klickt weiter der Teiler-Fall.

Regel für Bleiben oder Streichen: Ein Rest, der nur eine Funktion aufruft oder einen geprüften Wert an eine Vorlage bindet, ohne eigene Bedingung, ist hingenommen (etwa `logUncaught()` in 3726, 0,2 s). Ein Rest mit eigener Bedingung oder ein ganzer Weg vom Hauptprozess bis auf den Bildschirm, den sonst nichts prüft, lässt den Fall bleiben.

Bleiben:

- **2206 Git-Branch in der Statusleiste:** `branch.test.ts` und `branch-watch.test.ts` decken das Lesen von `HEAD` und den Wächter. Der Weg ins Fenster (`routes/git.ts` startet `showGitBranch` auf `git.watchBranch`, `api.git.onBranch` in `EnvironmentView.vue`, `.statusbar .branch` mit Tooltip „Branch: …“, Verschwinden ohne Repo) prüft kein anderer Fall und kein Unit-Test. Ohne Komponententests (Ticket testing/83) bleibt der Fall.
- **4786 Automatisch speichern pausiert bei Änderung von außen:** `auto-saver.test.ts` deckt das Pausieren. Dass „Meine Fassung behalten“ das Speichern wieder anstößt (`keepMine` in `FilePreview.vue`: `if (model.dirty.value) autoSaver.touch()`), ist Komponentenlogik und sonst nirgends geprüft; „lässt mit * die Wahl“ läuft ohne „Automatisch speichern“. Mit `FilePreview.test.ts` (Ticket 40) kann der Fall fallen.

Hilfen: `startedFrom`, `transcriptOf` und das Sichern/Zurückschreiben der drei Transkripte im Block „Herkunft“ (nur 6206 schrieb dort `entrypoint`), `fileRow` im Block „Mit der Tastatur durch die App“ (nur 5889). `docs/electron-testing.md`: BOM/CRLF und Überschreiben/eigene Speicherung/Löschen/zu groß stehen jetzt als Unit-Tests.

Laufzeit Stufe `fake` (Windows, dieselbe Maschine): vorher 145 Fälle, 1451 s Fallzeit unter Last, etwa 15,6 min ohne Last (Erkundung). Nachher 133 bestanden, 3 übersprungen, 16,9 min Wand und 1001 s Fallzeit (Summe der Einzelzeiten aus dem `list`-Reporter), gelaufen 01:42–02:01 am 2026-12-08. **Unter Last:** Parallel arbeitete die Session zu Ticket testing/100 (E2E-Messung), weitere Electron-Prozesse liefen; die Wandzeit ist deshalb nicht mit den 15,6 min vergleichbar, und die Fallzeiten vorher und nachher stammen aus unterschiedlicher Last. Eine Messung ohne Last steht aus. Lastunabhängig: Die zwölf gestrichenen Fälle kosteten laut Tabelle der Erkundung zusammen 97,9 s (3323 7,1; 3726 0,2; 4298 6,7; 4662 8,3; 4686 8,6; 4702 7,6; 4719 8,4; 5018 9,9; 5628 7,7; 5889 7,6; 6206 7,4; 6455 8,4), also gut 1,5 min weniger statt der erwarteten knapp 2 (2206 und 4786 bleiben). `node_modules/paket` und „langsamer Start“ in `tests/fakes/platform.ts` nutzen weiter andere Fälle. `real`, `sprache` und `englisch` grün.


**Koordinator (2026-12-08):** 4786 ist mit Ticket 40 (`FilePreview.test.ts`, `editor-session.test.ts`: beide Zweige von `keepMine`) in 68489fe entfernt. 2206 wurde mit Ticket 46 ebenfalls entfernt, die Prüfung (Opus-Subagent, 2026-12-08) aller in 68489fe gestrichenen Fälle gegen die Regel aus Ticket 39 hat ihn zurückgeholt: `routes/git.ts` und `showGitBranch` (`git/branch-watch.ts`) haben eigene Bedingungen und keinen Test. 2206 bleibt E2E, bis diese Module Unit-Tests haben; „Entfernt“ bleibt darum offen.

- 2026-12-18, Prüfung gegen ADR 0022 (testarchitektur/74): 13 der 14 Fälle sind erledigt, der vierzehnte (2206) hat sich vom Duplikat zur Journey gewandelt. Empfehlung: **schließen** (der Nutzer entscheidet; Status unverändert).
  - Erledigt: `tests/e2e/fake/` und `tests/e2e/minimap.e2e.mjs` gibt es nicht mehr (testing/55); in `npx playwright test --list` (172 Fälle, Stufe `fake`) steht keiner der 14 Titel. 4786 fiel mit testing/86. Die Unit-Tests der Liste bestehen, jetzt unter `tests/unit/` und zum Teil als `*.node.test.ts`: `main/explorer/save.test.ts`, `renderer/src/composables/use-edit-model.node.test.ts`, `renderer/src/preview/auto-saver.node.test.ts`, `renderer/src/sessions/raster-tiles.node.test.ts`, `main/diagnostics/logger.test.ts`, `renderer/src/terminal/insert-target.node.test.ts`, `main/explorer/entry-menu.test.ts`, `renderer/src/search/file-index.test.ts`, `main/git/branch.test.ts`.
  - 2206 (Git-Branch in der Statusleiste): Die Box „Entfernt: 2206“ ist durch ADR 0022 überholt, nicht erfüllt. testing/49 (Zeile 05-a) hat den Fall zur Journey gemacht: `tests/e2e/jobs/08-parallel-in-worktrees-arbeiten/worktree-im-blick.e2e.mjs`, „Die Statusleiste nennt den Branch des Ordners und folgt einem Wechsel“ (schreibt `.git/HEAD` von außen, prüft Statusleiste und abgetrennten HEAD; Grenzen: Dateiwächter, IPC). Die Datei habe ich gelesen.
  - Rest (kein Teil der Abnahme dieses Tickets, aber die Lücke hinter dem Fall): `showGitBranch` (`src/main/git/branch-watch.ts`, aufgerufen in `src/main/ipc/routes/git.ts`) hat weiter keinen eigenen Unit-Test. `tests/unit/main/git/branch-watch.test.ts` prüft nur `watchGitBranch`, `tests/unit/main/app/compose-routen.test.ts` nur, dass jeder Zusammenbau seinen eigenen Teil hat. Die Journey deckt das Veröffentlichen, nicht das Abmelden. Umgeschriebener Rest, falls gewünscht: „Unit-Test für `showGitBranch`: meldet den Stand ans Fenster und hört auf, wenn das Fenster schließt.“
- 2026-12-18, Nutzer (über testarchitektur/74): Geschlossen wie empfohlen: 13 der 14 Fälle sind weg, 2206 lebt als Journey (ADR 0022).
