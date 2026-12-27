---
stage: build
---

# 45: E2E Job 03 „Mit einer Session arbeiten“ als Journeys

**Früher:** `technik/209`

**What to build:** Die Fälle aus 05-raster-und-terminal, 07-terminal-anhaengen, 15-tastatur, 19-umbenennen, 69-terminals-ausgabe-links unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/03-mit-einer-session-arbeiten/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 03. Eigene Dateien: 05-raster-und-terminal, 07-terminal-anhaengen, 15-tastatur, 19-umbenennen, 69-terminals-ausgabe-links.

## Abnahmekriterien

- [x] `tests/e2e/jobs/03-mit-einer-session-arbeiten/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [ ] `MINIMAP_E2E_GREP='Mit einer Session arbeiten' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Übergabe von 42 (14. Dezember 2026)

Zwei Fälle aus `tests/e2e/fake/12-datei-aufs-terminal.e2e.mjs` gehören zu Job 03 (Tippen in die Session, kein Pfad), übergeben von 42. Die Datei enthält nur noch sie:

- „fügt mit Strg+V Text ein und macht mit Umschalt+Enter eine neue Zeile“ (nur Windows), `12-datei-aufs-terminal.e2e.mjs:63`
- „fügt mit Rechtsklick einmal ein und meldet die rechte Taste nicht im Mausmodus (T14)“ (nur Windows), `12-datei-aufs-terminal.e2e.mjs:91`

Ist beides eingeordnet, fällt die Datei weg.

### Bestandstabelle (14. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2** nach unten (Test neu geschrieben, je einmal rot gesehen); **3** gestrichen, eine Journey oder ein bestehender Test prüft dasselbe (Datei:Zeile selbst nachgesehen); **anderer Job**. Datei:Zeile der alten Fälle auf dem Stand c2352522c. Use Cases und Journeys: `tests/e2e/jobs/03-mit-einer-session-arbeiten/job.md` (UC = Use Case dort). Fälle zusammengesetzter `test(…)` stehen als Teilzeilen.

**`05-raster-und-terminal.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 05-a „zeigt den Git-Branch in der Statusleiste und folgt einem Wechsel“ | 05:34 | anderer Job | Job 08 „Parallel in Worktrees arbeiten“, 49 (Übergabe dort unter `## Comments`); bleibt als einziger Fall in der Datei |
| 05-b „zeigt den Start in einem Rahmen und lässt Claude Code dort nach dem Vertrauen fragen“ | 05:53 | 1 | UC 1, Abzweig „Claude Code fragt im Rahmen nach dem Vertrauen; nach „j“ läuft die Session“ (Bilder `start-schritte`, `start-gescheitert`) |
| · Rahmen bleibt, wo er ist (`rectsOfSession`) | 05:66 | 3 | ohne Ersatz: Lage in Pixeln, keine Grenze; die Journey zeigt in Schritt 8 das Terminal im selben Rahmen. Alle Schritte stehen von Anfang an: `StartSteps.test.ts:35` |
| · keine Meldung in der Ecke (`operation-stack`) | 05:72 | 3 | `tests/unit/renderer/src/stores/new-session.test.ts:47` (Fehler im Vollbild, nicht als Meldung); Journey Schritt 3 |
| 05-c „behält die Größe des Terminals beim Umzug zwischen Kachel und Vollbild“ | 05:106 | 1 | UC 2 „Getipptes kommt in der Session an; ihr Terminal behält die Größe zwischen Kachel und Vollbild“, Schritte 3 und 5 |
| 05-d „zeigt nach Platzhaltern und synchronisierter Ausgabe das Bild und zeichnet nach einer Größenänderung neu“ | 05:146 | 1 | UC 2, Abzweig „Nach einer Größenänderung des Fensters zeichnet die Session in der neuen Größe“ |
| 05-e „misst die Leisten über dem Terminal im Vollbild“ | 05:226 | | |
| · Messung (nur Protokoll `MESSUNG10`, Bilder nur mit `MINIMAP_E2E_SHOTS10`) | 05:259 | 3 | prüfte nichts; einmalige Messung für Feinschliff 10 |
| · Angaben beginnen nie mit „·“ | 05:271 | 3 | ohne Ersatz: Die Sessions der Ausgangslage haben immer ein Statuswort vorn, die Prüfung trifft den Fall ohne Statuswort nie. Die Regel ist CSS (`SessionHeader.vue:283`, `:287`), das happy-dom nicht berechnet |
| 05-f „nennt eine unbenannte Session überall gleich“ | 05:287 | | |
| · Name aus der ersten Antwort | 05:294 | 3 | `tests/unit/shared/session-title.test.ts:9`, `tests/unit/renderer/src/sessions/session-names.test.ts:10` |
| · Kachel, Kopfzeile, Auswahl daneben | 05:320 | 3 | `tests/unit/renderer/src/components/sessions/session-without-title.ssr.test.ts:26` |
| · Session-Baum der Seitenleiste | 05:325 | 2 neu | `tests/unit/renderer/src/components/sessions/SessionTree.test.ts:200` „nennt eine Session ohne Titel wie überall nach ihrer ersten Nachricht“ |

**`07-terminal-anhaengen.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 07-a „zeigt das Terminal erst, wenn sein Bild steht, und gibt vorher Getipptes weiter“ | 07:35 | 1 | UC 1 „Vor dem ersten Bild Getipptes kommt als Eingefügtes in der neuen Session an“ (Bild `start-erstes-bild`); statt Alt-Klick „Mit Optionen“ (derselbe Dialog; Alt-Klick ohne eigenen Test) |
| · Zeilen der Schritte rücken nicht (T6) | 07:52 | 3 | `StartSteps.test.ts:35` (alle Schritte von Anfang an) |
| · Klick auf die Schritte nimmt die Tastatur nicht (T3) | 07:69 | 1 | UC 1 Hauptweg, Schritt 5; dazu `StartSteps.test.ts:167` |
| · Rahmen bleibt, Statuswort nicht mehr „startet“ | 07:78 | 3 | Statuswort „startet“ nur beim Start: `SessionHeader.test.ts:193`, `:224`; Lage ohne Ersatz wie bei 05-b |
| 07-b „zeigt den Grund, wenn attach vor dem ersten Bild endet, und versucht es erneut“ | 07:90 | 1 | UC 5 „Kachel und Vollbild nennen den Grund; „Erneut versuchen“ hängt neu an“, Schritte 4 bis 7 (Bild `anhaengen-gescheitert`) |
| 07-c „zeigt auf der Kachel, wenn attach scheitert, und hängt über den Knopf neu an“ | 07:130 | 1 | dieselbe Journey, Schritte 1 bis 3 (Bild `kachel-gescheitert`); derselbe `scheitert…`-Fixture, darum eine Journey statt Hauptweg und Abzweig |
| 07-d „hängt nach einem Absturz des Helfers … wieder an (terminal/70)“ (nur Windows) | 07:171 | 1 | UC 5, Abzweig „Nach einem Absturz des Helfers hängt jede Kachel von selbst wieder an, mit einem Hinweis“ |
| 07-e „zeigt im Vollbild „Neu verbinden“, wenn attach mit Fehler endet, und verbindet damit neu“ | 07:245 | 1 | UC 5, Abzweig „„Neu verbinden“ hängt wieder an, nachdem attach mit Code 1 endete“ (Bild `vollbild-beendet`) |
| 07-f „zeigt Fortschritt und Ergebnis beim Beenden einer Session“ | 07:291 | 1 | UC 7 „Die Session ist beendet, Fortschritt und Ergebnis stehen im Fenster“ |
| · Reihenfolge der Vorgänge im Diagnoseexport (`sessions:stop.*`) | 07:349 | 3 | Reihenfolge: `tests/unit/main/quit/stop.test.ts:64`, `:79`, `:142`; `stop-from-window.test.ts:72`; Vorgänge im Export: `tests/unit/main/adapters/electron/diagnostics.test.ts:89`, `:101` |
| 07-g „zeigt die Farben aus claude attach und stellt xterm.js auf die Plattform ein“ | 07:370 | | |
| · Truecolor kommt an | 07:411 | 1 | UC 2 Hauptweg, Schritt 2 |
| · ConPTY, Schrift, Vordergrund | 07:412 | 3 | `tests/unit/renderer/src/terminal/terminal-look.test.ts:8`, `:15`, `:21`; `use-terminal-font.test.ts:10` |

**`15-tastatur.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 15-a „führt aus dem Vollbild-Terminal mit jedem Kürzel zum Ziel, ohne dass die PTY etwas bekommt“ (nur Windows) | 15:84 | 1 | UC 3 „Jedes Kürzel führt aus dem Terminal zum Ziel, die Session bekommt keins“, Schritte 1 bis 5, 8 bis 10; statt `pause` prüft Strg+O am Ende die Mitschrift genau |
| 15-b „Strg+Alt+Pfeil wechselt aus einem Terminal das Feld, ohne dass die PTY etwas bekommt (app-rahmen/41)“ (nur Windows) | 15:148 | 1 | dieselbe Journey, Schritte 6 und 7; Strg+Alt+Hoch ohne Nachbarn: `tests/unit/renderer/src/stores/view.neighbour.test.ts:72` (3) |
| 15-c „zeigt die Kürzel in den Tooltips“ | 15:200 | | |
| · „Neue Session“, de und en | 15:204 | 3 | `tests/unit/renderer/src/app/shortcut.test.ts:43` |
| · Reiter „Work (Ctrl+Shift+S)“ | 15:210 | 2 neu | `tests/unit/renderer/src/components/frame/SidePanel.test.ts:86` |
| · ⋯-Menü nennt Strg+Umschalt+D und U | 15:212 | 3 | ohne Ersatz für das Menü selbst; die Texte mit Kürzel: `shortcut.test.ts:29` bis `:34` |
| · „Zurück zu den Sessions (Ctrl+Shift+G)“ | 15:221 | 2 neu | `tests/unit/renderer/src/components/sessions/EndedList.test.ts:25` |
| · Sprache über das Menü, englische Ansichten | 15:226 | 3 | Umschalten über das Menü: Stufe `sprache` (`tests/e2e/sprache/gemerkt.e2e.mjs:18`); englische Kürzel-Texte: `shortcut.test.ts:22`, `:43`; die englischen Namen der Ansichten („All sessions“, „Switch Workspace“) ohne eigenen Test, sie stehen nur im Katalog |

**`19-umbenennen.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 19-a „zeigt „Umbenennen“ im Rechtsklick-Menü wie ✎“ | 19:40 | 3 | `tests/unit/renderer/src/stores/terminals.sessions.test.ts:257`, `:266` (Eintrag mit Grund); Menü des Hauptprozesses: `tests/unit/main/menu/session-menu.test.ts:29` |
| 19-b „tippt /rename in das Terminal der App, aus Kopfzeile und Kachel“ | 19:57 | 1 | UC 6 „/rename kommt in der Session an; Kopfzeile und Kachel tragen den neuen Namen“ |

**`69-terminals-ausgabe-links.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 69-a „Shell behält lange Unicode-Ausgabe …“ (Schleife, `Shell`) | 69:91 | anderer Job | Job 11 „Eine Shell nutzen“, 52 (Übergabe dort); bleibt in der Datei |
| 69-b „Session behält lange Unicode-Ausgabe beim Scrollen und kopiert die umgebrochene Auswahl“ (Schleife, `Session`) | 69:91 | 1 | UC 4 „Lange Ausgabe bleibt beim Lesen stehen, die umgebrochene Zeile kommt ganz in die Zwischenablage“ |
| 69-c „die Shell öffnet Web-Links und zeigt normale Dateipfade als Text“ | 69:171 | anderer Job | Job 11, 52; bleibt in der Datei |

**`12-datei-aufs-terminal.e2e.mjs`** (übergeben von 42)

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 12-e „fügt mit Strg+V Text ein und macht mit Umschalt+Enter eine neue Zeile“ (nur Windows) | 12:63 | 1 | UC 2, Abzweig „Strg+V, Umschalt+Enter und Rechtsklick wirken wie in Windows Terminal, auch im Mausmodus“, Schritte 3 und 4 |
| 12-g „fügt mit Rechtsklick einmal ein und meldet die rechte Taste nicht im Mausmodus (T14)“ (nur Windows) | 12:91 | 1 | derselbe Abzweig, Schritte 2, 5 bis 7 |

**Entscheidungen beim Schneiden:** Neue Session starten, Umbenennen und Beenden liegen in Job 03, weil kein anderer Job sie trägt und sie zum Weg „Session öffnen und tippen“ gehören. Die Kürzel aus dem Terminal (auch Strg+Alt+Pfeil, das Felder wechselt) bleiben in Job 03: Geprüft wird, dass Tasten aus der Session heraus nicht bei claude ankommen; Job 06 prüft die Felder. Der Absturz des PTY-Helfers ist ein Abzweig von UC 5 (eigene Grenze: Prozess des Helfers), keine Eigenschaft für 54, weil der Nutzer dabei in Sessions arbeitet und den Hinweis schließt. Der Git-Branch (05-a) geht an Job 08, weil der Branch die Umgebung kennzeichnet, in der Worktrees entstehen; Job 03 hat dafür keinen Use Case.

**Was in `tests/e2e/fake/` stehen bleibt:** `05-raster-und-terminal.e2e.mjs` nur 05-a (49), `69-terminals-ausgabe-links.e2e.mjs` nur 69-a und 69-c (52). Gelöscht: `07-terminal-anhaengen`, `15-tastatur`, `19-umbenennen`, `12-datei-aufs-terminal`.

Gemeinsame Dateien: keine geändert (`shared.mjs`, `driver.mjs`, `fixtures.mjs`, `run.mjs` unverändert). `ausgangslage.mjs` des Jobs wiederholt `runInBackground`, `received` und `attachStarted` aus Job 05 in erweiterter Form (mehrere Sessions, Name, eigene Session-ID); ein gemeinsamer Ort in `tests/e2e/support/` wäre ein späterer Schritt (55).

### Rot sehen (14. Dezember 2026)

Je Journey eine Wirkung im Produkt kurz zurückgenommen, mit `npm run build:e2e` gebaut, `MINIMAP_E2E_GREP='Mit einer Session arbeiten'` gelaufen (zwei Journeys in einem zweiten Lauf mit eigenem Filter), danach `src/` zurückgesetzt (`git status` unter `src/` leer).

| Journey | Zurückgenommen | Scheiternder Schritt |
| --- | --- | --- |
| UC 1 „Vor dem ersten Bild Getipptes kommt als Eingefügtes in der neuen Session an“ (7 Schritte) | `terminal.paste(typed)` im Watch auf `shown`, `TerminalPane.vue` | 7 „Mitschrift: das Getippte als Eingefügtes“ |
| UC 1 „Claude Code fragt im Rahmen nach dem Vertrauen; nach „j“ läuft die Session“ (9) | `emit('confirm')` in `StartFailure.vue` | 7 „„In Minimap bestätigen““ |
| UC 2 „Getipptes kommt in der Session an; ihr Terminal behält die Größe zwischen Kachel und Vollbild“ (5) | `api.terminal.write` in `input()`, `TerminalPane.vue` | 4 „„weiter bitte“ tippen, Enter“ (damals Schritt 5). Ein erster Versuch gegen den Schritt „Kopfzeile beginnt mit dem Status“ blieb grün; der Schritt prüfte in dieser Ausgangslage nichts und ist gestrichen (Tabelle oben, 05:271) |
| UC 2 „Nach einer Größenänderung des Fensters zeichnet die Session in der neuen Größe“ (5) | `api.terminal.resize` im `resizeThrottle`, `TerminalPane.vue` | 5 „attach zeichnet in der neuen Größe“ |
| UC 2 „Strg+V, Umschalt+Enter und Rechtsklick wirken wie in Windows Terminal, auch im Mausmodus“ (7, nur Windows) | nicht möglich, siehe unten | scheitert hier ohne Eingriff an 3 „Text in die Zwischenablage legen, Strg+V“ |
| UC 3 „Jedes Kürzel führt aus dem Terminal zum Ziel, die Session bekommt keins“ (10, nur Windows) | `switchesPane` in `terminal-keys.ts` | 7 „Strg+Alt+Rechts, Strg+Umschalt+W“ (Ansage „Feld 2 von 2“) |
| UC 4 „Lange Ausgabe bleibt beim Lesen stehen, die umgebrochene Zeile kommt ganz in die Zwischenablage“ (6) | nicht möglich, siehe unten | scheitert hier ohne Eingriff an 6 „Strg+C“ |
| UC 5 „Kachel und Vollbild nennen den Grund; „Erneut versuchen“ hängt neu an“ (7) | `$emit('retry')` in `TileSurface.vue` | 2 „„Erneut versuchen“ auf der Kachel“ |
| UC 5 „„Neu verbinden“ hängt wieder an, nachdem attach mit Code 1 endete“ (4) | `emit('reconnect')` in `TerminalLostBanner.vue` | 3 „„Neu verbinden““ |
| UC 5 „Nach einem Absturz des Helfers hängt jede Kachel von selbst wieder an, mit einem Hinweis“ (5, nur Windows) | `notices.showNotice(…reconnected)` in `stores/terminals.ts` | 2 „Der Helfer der Terminals stürzt ab“ (Hinweis) |
| UC 6 „/rename kommt in der Session an; Kopfzeile und Kachel tragen den neuen Namen“ (7) | Befehl `/rename` in `src/main/rename/index.ts` (zu `/umbenennen`) | 3 „„Umbenennen …“, „Aus der Kopfzeile“ und Enter“ |
| UC 7 „Die Session ist beendet, Fortschritt und Ergebnis stehen im Fenster“ (7 unter Windows, 5 sonst) | `deps.cli.stop` in `src/main/quit/stop.ts` (nach 1,5 s Erfolg ohne `claude stop`) | 7 „agents.json: claude stop hat die Session beendet“ |

**Zwischenablage auf diesem Rechner:** In der Sitzung dieses Writers war die Zwischenablage von Windows nicht erreichbar (`Get-Clipboard` und `Set-Clipboard` scheitern mit „Der angeforderte Clipboard-Vorgang war nicht erfolgreich“; `host.clipboard.read()` liefert nach `write` einen leeren Text). Daran scheitern die beiden Journeys mit Zwischenablage und ebenso der unveränderte alte Fall „Shell behält lange Unicode-Ausgabe …“ in `69-terminals-ausgabe-links.e2e.mjs`. Bis zum ersten Schritt mit Zwischenablage liefen beide Journeys grün. `GetOpenClipboardWindow` nennt kein Fenster, das die Zwischenablage hält; der Grund liegt in der Umgebung der Sitzung, nicht in einem Prozess. Grün und „Rot sehen“ für die beiden Journeys stehen aus, auf einem Rechner mit Zwischenablage (Orchestrator oder CI); die alten Fälle dazu (12-e, 12-g, 69 Session) sind schon gelöscht.

### E2E-Läufe (14. Dezember 2026, Windows)

- `MINIMAP_E2E_GREP='Mit einer Session arbeiten' node tests/e2e/run.mjs --stage=fake` (Endstand, nach den letzten Änderungen): 10 bestanden, 0 übersprungen, 2 gescheitert (die Journeys mit Zwischenablage, siehe oben), 2,3 min.
- Was in alten Dateien bleibt: „zeigt den Git-Branch in der Statusleiste …“ 1 bestanden (16 s); „die Shell öffnet Web-Links …“ 1 bestanden (16 s); „Shell behält lange Unicode-Ausgabe …“ gescheitert an der Zwischenablage (wie oben, Fall unverändert).
- Journeys neu: 12 (davon 4 nur unter Windows). Alte Fälle entfernt: 20 von 23 (bleiben 05-a, 69-a, 69-c). `minimumPassed.fake` setzt der Orchestrator nach dem Merge.

- 2026-12-14, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits 20f5ae331 bis 52beb597d. Gezielt 10 von 12 grün; die zwei Journeys mit Zwischenablage (UC 2 Windows-Tasten, UC 4) scheiterten bei gesperrtem Bildschirm, grün und rot sehen im Gesamtlauf offen. Journeys +12, alte Fälle -20.
- 2026-12-14, von 53: Fall 06-b „zeigt ein gescheitertes Beenden als Hinweis im Fenster, ohne Dialog des Systems“ (`tests/e2e/fake/06-rueckfragen.e2e.mjs:125`, Datei gelöscht) gehört zu Job 03. Er steht jetzt als Use Case 9 „Wenn das Beenden scheitert“ in `tests/e2e/jobs/03-mit-einer-session-arbeiten/job.md`, Journey in `wenn-das-beenden-scheitert.e2e.mjs` (Rot gesehen an Schritt 2). Die übrigen Use Cases von Job 03 blieben unverändert.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel` (Journey 03 ausgabe-lesen und Strg+V), dazu „Rot sehen“ für die Zwischenablage-Journeys. Deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.
  - Produktbefund aus dem Review: Endet `claude attach` mit Grund vor dem ersten Bild und kommt der Exit später als 150 ms (`SETTLE_QUIET_MS`), zeigt die Kachel „„claude attach“ wurde beendet (Code 2).“ statt „Verbinden gescheitert“ (`TerminalPane.vue` `failWithScreen`). Die Fixture ist angepasst, das Produkt nicht.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).

- 2026-12-14, Orchestrator: Nach dem Merge von origin/main (5791be685) ist der Job im vollen Lauf rot (Rückfrage zu parallelen Schreibern, Strg+Umschalt+R, Markdown-Vorschau u. a. aus main). Zurück in die Bauspalte, Kriterium „E2E grün“ wieder offen; Nachzug in 58.

- 2026-12-15, Orchestrator, Stand 24ac7fdac (main gemergt, testing/56–58 gemergt): `npm run test:e2e:parallel` grün ohne Wiederholung (fake 139 bestanden, 1 übersprungen; real 31, sprache 1, englisch 1; 466 s). `quality:change -- --base origin/main` ohne Befund. `npm run check`: Tests grün (13423), scheitert nur in `fallow health` an `src/renderer/src/components/frame/EnvironmentView.vue:224` (Template, kognitiv 16), Datei gegenüber origin/main unverändert, also aus main. Darum bleibt das Kriterium mit `npm run check` offen.
