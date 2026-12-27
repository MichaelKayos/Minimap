---
stage: build
---

# 44: E2E Job 02 „Sehen, wo ich gebraucht werde“ als Journeys

**Früher:** `technik/208`

**What to build:** Die Fälle aus 02-umgebung-und-sessions, 17-subagents, 22-session-baum, 22b-session-baum-menue unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 02. Eigene Dateien: 02-umgebung-und-sessions, 17-subagents, 22-session-baum, 22b-session-baum-menue.

## Abnahmekriterien

- [x] `tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [x] Die README-Bilder dieser Dateien entstehen in den Journeys mit `readmeShot`, und `npm run screenshots` liefert weiter alle sechs Bilder.
- [ ] `MINIMAP_E2E_GREP='Sehen, wo ich gebraucht werde' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Bestandstabelle (14. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2** nach unten, Test neu geschrieben (vor dem Löschen, je einmal rot gesehen); **3** gestrichen, ein bestehender Test oder eine Journey prüft dasselbe (Datei:Zeile selbst nachgesehen). Use Cases und Journeys: `tests/e2e/jobs/02-sehen-wo-ich-gebraucht-werde/job.md`. Zeilen der alten Dateien: Stand 406656306. Zusammengesetzte `test(…)` stehen als Teilzeilen.

**`02-umgebung-und-sessions.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 02-a „öffnet die Umgebung einmal und zeigt Sessions nach Status“ | 02:45 | | |
| · Karte „3 Sessions“, Bilder `startseite` | 02:47 | 1 | UC 1 „Die wartende Session steht vorn im Raster und zeigt geöffnet ihre Frage“, Schritte 1 und 2 (neu: „1 Ordner braucht dich“) |
| · Logo und Einleitung der Startseite | 02:49 | 3 | `tests/unit/renderer/src/components/start/StartPage.test.ts:34` |
| · Zahlen je Status, keine „beendet“ | 02:67 | 1 | UC 1, Schritt 4 |
| · Reihenfolge, beendete fehlt, „Beendet (1)“, Bild `session-raster` | 02:74 | 1 | UC 1, Schritte 5 und 6; Logik: `tests/unit/renderer/src/stores/sessions.test.ts` „Raster, Beendet und Archiv“ (2 neu), `raster-tiles.test.ts:16` |
| · Explorer zeigt `README.md` | 02:76 | 3 | Journeys in Job 05 und UC 3 dieses Jobs, Schritt 1 |
| · Startseite, „Ordner öffnen“ mit Nordlicht: das offene Fenster kommt nach vorn | 02:79 | anderer Job | Job 01, neu als Journey `jobs/01-projekt-aufnehmen/offene-umgebung-nach-vorn.e2e.mjs` (UC 4 „Offene Umgebung nach vorn holen“) |
| 02-b „hält den Tastaturfokus im schmalen Explorer …“ | 02:92 | anderer Job | Job 04, 46 (Übergabe dort); bleibt in `fake/02` |
| 02-c „zeigt das Transkript und führt archivierte Sessions im Archiv“ | 02:132 | | |
| · Eintrag mit Datum und letzter Nachricht | 02:137 | 1 | UC 4 „Der Verlauf der beendeten Session steht als Markdown da, ihr Link geht an den Browser“, Schritt 2; Datum: `EndedList.test.ts:54` |
| · Leseansicht, Markdown beider Seiten | 02:140 | 1 | UC 4, Schritte 3 und 4; Darstellung: `ReadingView.test.ts:61`, `tests/unit/renderer/src/sessions/message-markdown.test.ts` |
| · Zeilennummern je Block ab 1, Liste ohne Nummern | 02:148 | 1 | UC 4, Schritt 5 (echtes CSS, nur im Fenster prüfbar) |
| · Code kopieren ohne Nummern | 02:166 | 1 | UC 4, Schritt 6 (Zwischenablage) |
| · Link geht an den Browser | 02:168 | 1 | UC 4, Schritt 7 |
| · Archiv (1), Eintrag öffnet Leseansicht | 02:185 | 1 | UC 4, Schritt 8; Liste: `ArchiveList.test.ts:53` |
| · in neuem Feld neben der Leseansicht (terminal/35) | 02:189 | 3 | `tests/unit/renderer/src/frame/main-view.test.ts:154` |
| 02-d „schließt mit Esc nur die Rückfrage zum Beenden …“ | 02:198 | anderer Job | Job 12, 53 (Übergabe dort); bleibt in `fake/02` |
| 02-e „lässt die Stelle stehen, wenn darüber Nachrichten als Markdown erscheinen“ | 02:251 | 1 | UC 4, Abzweig „Wer weiter oben liest, behält seine Stelle, während darüber Markdown erscheint“ (Web-Worker und Layout) |
| 02-f „führt beendete Sessions hinter „Beendet“ und bringt eine fortgesetzte ins Raster“ | 02:329 | | |
| · beendete nicht im Raster, „Beendet (1)“ | 02:346 | 1 | UC 1, Schritte 5 und 6 |
| · „Daneben öffnen“ bietet nur Sessions des Rasters | 02:350 | 2 neu | `tests/unit/renderer/src/stores/sessions.test.ts` „Raster, Beendet und Archiv“ (`inRaster`, das `EnvironmentView.vue:273` dem Popup gibt); Popup: `SessionPicker.test.ts:53` |
| · wartende über den Session-Baum öffnen, markiert | 02:358 | 1 | UC 3 „Die Session aus dem Baum öffnet sich im Vollbild und ist dort markiert“, Schritte 7 und 8 |
| · Liste: nur beendete, nicht archivierte | 02:367 | 3 | `EndedList.test.ts:44` |
| · Fortsetzen scheitert, Eintrag und Meldung bleiben | 02:373 | 1 | UC 5 „Fortsetzen nennt den Grund von Claude Code; läuft die Session, steht sie wieder im Raster“, Schritte 2 bis 4 |
| · läuft sie, leer, Kachel im Raster, „Beendet (0)“ gesperrt | 02:378 | 1 | UC 5, Schritte 4 bis 6 |
| 02-g „bringt die Art eines gescheiterten Fortsetzens über das echte IPC …“ | 02:398 | 1 | UC 5, Schritte 2 und 3 |

**`17-subagents.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 17-a „zeigt Name und Status in Kachel und Vollbild, live“ | 17:39 | | |
| · ohne Subagents keine Zeile | 17:51 | 3 | `SubagentList.test.ts:36` |
| · zwei Subagents, Zeile und Tooltip | 17:56 | 1 | UC 2 „Kachel und Kopfzeile nennen die Subagents live, das Terminal bleibt, wie es war“, Schritte 2 und 3 |
| · Name vom Model nur als Text | 17:66 | 3 | Tooltip: `tests/unit/renderer/src/sessions/session-facts.test.ts:212`; Liste: `SubagentList.test.ts:30` |
| · Ende aus dem Eltern-Transkript | 17:68 | 1 | UC 2, Schritt 4; Lesen: `tests/unit/main/adapters/claude-data/subagents.test.ts:69` |
| 17-b „verändert mit vielen Subagents weder Terminal noch seine Größe“ | 17:84 | | |
| · dreißig Subagents, Terminal bleibt, Laufende im Tooltip oben | 17:119 | 1 | UC 2, Schritt 5; laufende vorn: `tests/unit/shared/sessions/session-list.test.ts:117` |
| · Fußzeile ragt nicht aus der Kachel | 17:137 | 1 | UC 2, Schritt 5 |
| · Vollbild: Zahl in der Kopfzeile, Namen im Tooltip, keine eigene Zeile | 17:147 | 1 | UC 2, Schritte 6 und 7; Tooltip: `SessionHeader.test.ts:161` |
| · ohne Subagents: Kopfzeile ohne Angabe | 17:167 | 1 | UC 2, Schritt 8; `SessionHeader.test.ts:173` |

**`22-session-baum.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 22-a „wechselt per Klick, Menü und Tastatur zwischen Explorer und Sessions“ | 22:53 | 1 | UC 3 „Die Session aus dem Baum öffnet sich im Vollbild und ist dort markiert“, Schritte 1 bis 3 und 9; Pfeiltasten: `session-tree-keys.test.ts` |
| 22-b „zeigt die Sessions als Baum, fasst Beendete zusammen und öffnet eine Session im Vollbild“ | 22:93 | 1 | UC 3, Schritte 4 bis 8; Aufbau: `SessionTree.test.ts:88` |
| 22-c „/ im Baum öffnet die Suche mit „Sessions“ …“ | 22:129 | anderer Job | Job 10, 51 (Übergabe dort); bleibt in `fake/22` |
| 22-d „hängt Sessions eines Tickets unter dessen Überschrift …“ | 22:165 | 1 | UC 3, Abzweig „Ein Ticket mit wartender Session sagt im Baum und über dem Baum, dass es dich braucht“, Schritte 2, 3 und 7; Ebene der Session darunter: `SessionTree.test.ts:88` |
| 22-e „hängt eine mit „claude --bg“ gestartete Session … unter die startende“ | 22:188 | 1 | UC 3, Abzweig „Eine mit „claude --bg“ gestartete Session steht eingerückt unter der startenden“; Lesen der Starts: `started-sessions.test.ts:31` |

**`22b-session-baum-menue.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 22b-a „Kontextmenü: Rechtsklick und Umschalt+F10 …“ | 22b:64 | 2 neu / 3 | neu: „In rechte Seitenleiste verschieben“ im Menü der Session, `tests/unit/shared/commands.test.ts` im Fall „das Menü einer Session“ (:67); sonst Einträge: `commands.test.ts:67` (Session), `:236` (Überschriften); Umschalt+F10 und Menütaste: `session-tree-keys.test.ts:60`, `SessionTree.shells.test.ts:168`; Esc mit Fokus zurück: `ContextMenu.test.ts:74`; Auf-/Zuklappen über das Menü: `SessionTree.menu.test.ts:130` |
| 22b-b „Tickets: Klick auf den Titel und „Ticket öffnen“ …“ | 22b:96 | anderer Job | Job 07, 48 (Übergabe dort); bleibt in `fake/22b` |
| 22b-c „„Alle Sessions“ und „Features“ über dem Baum …“ | 22b:132 | 1 | UC 3, Abzweig „Ein Ticket mit wartender Session …“, Schritte 1 und 4 bis 6; Board eines Features: Job 07 |
| 22b-d „Strg+F öffnet die Suche mit „Sessions“ …“ | 22b:167 | anderer Job | Job 10, 51 (Übergabe dort); bleibt in `fake/22b` |
| 22b-e „Tooltip: zeigt Titel und Status ohne Erklärtext und bleibt nahe am unteren Rand im Fenster“ | 22b:206 | 2 neu | Stelle: `tests/unit/renderer/src/sessions/session-tree-tip.test.ts` (neu, `tipSpot`/`tipTop` hatten keinen Test); Erscheinen nach 500 ms, `aria-describedby`, Verschwinden: `tests/unit/renderer/src/components/sessions/SessionTree.tip.test.ts` (neu); Inhalt ohne Erklärtext: `SessionTreeParts.test.ts:88` |
| 22b-f „zeigt unter einer Session ohne bekannten Ort den Grund, „Erneut versuchen“ …“ | 22b:260 | 2 neu | `tests/unit/renderer/src/components/sessions/SessionTree.row-error.test.ts` (neu); Ort aus `agents.json`: `canOpen` in `session-facts.ts:14` |
| 22b-g „ändert die Breite der Seitenleiste …; Breite und Reiter „Sessions“ bleiben über einen Neustart“ | 22b:301 | anderer Job | Job 06 „die Anordnung behalten“, 47 (Übergabe dort); bleibt in `fake/22b` |

**Was in `tests/e2e/fake/` stehen bleibt** (bis die Tickets der anderen Jobs sie übernehmen): `02-umgebung-und-sessions.e2e.mjs` mit 02-b (46) und 02-d (53); `22-session-baum.e2e.mjs` mit 22-c (51); `22b-session-baum-menue.e2e.mjs` mit 22b-b (48), 22b-d (51) und 22b-g (47). `17-subagents.e2e.mjs` ist gelöscht. In `tests/e2e/support/session-tree.mjs` fallen `explorerRow`, `labels` und `focusedKey`, `viewRow` ist nicht mehr exportiert.

**Use Cases geschnitten nach der Strategie:** „Beendete Session fortsetzen“ steht in Job 02, nicht in Job 03: Der Nutzer kommt über „Beendet“ dorthin, wo er weitermacht („damit ich dort weitermache“); Job 03 tippt in eine offene Session. Die Leseansicht steht als „Nachlesen, was eine beendete Session getan hat“ hier, weil „Beendet“ und „Archiv“ Teil der Übersicht sind. Die Breite der Seitenleiste geht an Job 06 („die Anordnung behalten“).

**Neue Tests der Kategorie 2** (je einmal rot mit zurückgenommener Wirkung, dann grün): `components/sessions/SessionTree.tip.test.ts` (`'session-tree-tip'` in `describedBy` zurückgenommen), `shared/commands.test.ts` (Sichtbarkeit von `session-right-sidebar` zurückgenommen), `stores/sessions.test.ts` „Raster, Beendet und Archiv“ (Filter `!isEnded` in `inRaster` entfernt), `sessions/session-tree-tip.test.ts` (`tipTop` gibt `top` zurück: 2 von 5 rot), `components/sessions/SessionTree.row-error.test.ts` (`failedId.value = session.id` auskommentiert: 2 von 3 rot; der dritte Fall prüft das Wegräumen und ist ohne Fehler trivial grün).

Gemeinsame Dateien: `shared.mjs`, `driver.mjs`, `fixtures.mjs` und `run.mjs` unverändert. Geändert: `tests/e2e/support/session-tree.mjs` (nur Hilfen entfernt, `project` und `transcripts` nicht mehr exportiert), `tests/e2e/jobs/01-projekt-aufnehmen/job.md` (Use Case 4 angehängt).

### Rot sehen (14. Dezember 2026)

Je Journey eine Wirkung im Produkt kurz zurückgenommen, mit `npm run build:e2e` gebaut, gefiltert gelaufen (acht Rücknahmen in einem Lauf, jede Journey scheitert an ihrem eigenen Schritt; UC 1 in einem zweiten Lauf), danach `git checkout -- src` (`git status` unter `src/` leer) und neu gebaut.

| Journey | Zurückgenommen | Scheiternder Schritt |
| --- | --- | --- |
| UC 1 „Die wartende Session steht vorn im Raster und zeigt geöffnet ihre Frage“ (7 Schritte) | Filter `!isEnded` in `inRaster`, `stores/sessions.ts` | 5 „Die wartende Kachel steht vorn, die beendete fehlt“ (das Weglassen der Sortierung allein blieb grün: Die wartende startete zuerst) |
| UC 2 „Kachel und Kopfzeile nennen die Subagents live, das Terminal bleibt, wie es war“ (8) | Zustand in `summary`, `SubagentList.vue` | 2 „Die Session startet zwei Subagents: die Kachel zählt sie“ |
| UC 3 „Die Session aus dem Baum öffnet sich im Vollbild und ist dort markiert“ (9) | `currentRow` für Sessions, `SessionTree.vue` | 8 „Im Baum ist die offene Session markiert, keine andere“ |
| UC 3 Abzweig „Ein Ticket mit wartender Session sagt im Baum und über dem Baum, dass es dich braucht“ (7) | `aria-label` von „Feature Backlog“, `SidebarViews.vue` | 4 „„Feature Backlog“ über dem Baum nennt das Ticket, das dich braucht“ |
| UC 3 Abzweig „Eine mit „claude --bg“ gestartete Session steht eingerückt unter der startenden“ (5) | `startedFrom` in `parents`, `sessions/session-tree.ts` | 3 „„Baumkind“ steht direkt unter der wartenden, eine Ebene tiefer“ |
| UC 4 „Der Verlauf der beendeten Session steht als Markdown da, ihr Link geht an den Browser“ (8) | `counter-reset: line`, `MarkdownView.vue` | 5 „Code-Blöcke haben Syntaxfarben und Zeilennummern, je Block ab 1“ |
| UC 4 Abzweig „Wer weiter oben liest, behält seine Stelle, während darüber Markdown erscheint“ (5) | Korrektur von `scrollTop` in `keepingPlace`, `ReadingView.vue` | 5 „Darüber erscheint der Rest als Markdown: die Stelle bleibt“ |
| UC 5 „Fortsetzen nennt den Grund von Claude Code; läuft die Session, steht sie wieder im Raster“ (6) | `data-failure-kind`, `EndedList.vue` | 2 „„Fortsetzen“: Claude Code verlangt die Bestätigung des Ordners“ |
| Job 01, UC 4 „Die schon offene Umgebung kommt nach vorn, ein zweites Fenster gibt es nicht“ (5) | `open.window.bringToFront()`, `main/windows/windows.ts` | 3 „„Ordner öffnen“, Nordlicht wählen: die App holt das Fenster von Nordlicht nach vorn“ |

### E2E-Läufe (14. Dezember 2026, Windows, mit der Sperre)

- `MINIMAP_E2E_GREP='Sehen, wo ich gebraucht werde' node tests/e2e/run.mjs --stage=fake`: erster Lauf 6 bestanden, 2 gescheitert, 1,4 min (Erwartung „2 Subagents“ statt „2 Subagents · fertig“ korrigiert; Schritt 6 von UC 4 an der Zwischenablage, siehe unten).
- Dasselbe mit `--screenshots --shard=1/1` und `MINIMAP_SCREENSHOT_OUTPUT_DIR` im Scratchpad: 7 bestanden, 1 gescheitert, 1,2 min, nur UC 4 Schritt 6 (Zwischenablage).
- Dasselbe mit Schritt 6 vorübergehend ohne `expect` (nicht eingecheckt): 8 bestanden, 0 übersprungen, 0 gescheitert, 59 s; „README-Screenshots (3 von 6)“: `startseite`, `session-raster`, `leseansicht`, angesehen (Seitenleiste auf „Dateien“, ein Feld, kein Tooltip, Pfad neutral).
- `MINIMAP_E2E_GREP='Offene Umgebung nach vorn'`: 1 bestanden, 15,5 s.
- Übrige alte Fälle, `--files=02-umgebung,22-session,22b-session`: 6 bestanden, 0 übersprungen, 0 gescheitert, 40 s.

**Zwischenablage:** Schritt 6 von UC 4 („Code kopieren“) scheiterte zweimal mit leerer Zwischenablage. Der Bildschirm war gesperrt (`Get-Process LogonUI` läuft; `Set-Clipboard` und `Get-Clipboard` scheitern auch in PowerShell). Der Schritt ist wie der alte Fall gebaut (`copyContents`); er ist bei entsperrtem Bildschirm noch einmal zu prüfen.

Journeys neu: 9 (8 in Job 02, 1 in Job 01). Alte Fälle entfernt: 15 von 21 (`test(…)`: 02 sieben, 17 zwei, 22 fünf, 22b sieben); 6 bleiben für andere Jobs. `minimumPassed.fake` in `tests/e2e/run.mjs` ist nicht geändert; der Orchestrator setzt ihn nach dem Merge.

Nachtrag (Prüfung vor der Übergabe): UC 1 und UC 4 stellen den Reiter „Dateien“ vor ihren README-Bildern selbst ein; UC 2 Schritt 5 prüft auch die Fußzeile der Kachel; neue Tests `SessionTree.tip.test.ts` und ein Fall in `commands.test.ts` (je rot, dann grün). Danach:

- `MINIMAP_E2E_GREP='Sehen, wo ich gebraucht werde'`: 7 bestanden, 1 gescheitert (UC 4 Schritt 6, Zwischenablage, Bildschirm weiter gesperrt), 1,2 min.
- `MINIMAP_E2E_GREP='Projekt aufnehmen'` (alle Journeys von Job 01 in einem Profil): 4 bestanden, 1 gescheitert, 1,1 min; gescheitert ist „Claude Code nachinstallieren“ von 43 an derselben gesperrten Zwischenablage, die neue Journey ist grün.
- Der eingecheckte Stand lief noch nie ganz grün in einem Lauf: UC 4 Schritt 6 braucht einen entsperrten Bildschirm.
- `npm run quality:change -- --base 406656306`: keine Befunde.

- 2026-12-14, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits 95dc2e4d8 bis c7f6dccb4. Gezielt 7 von 8 grün; UC 4 Schritt 6 (Zwischenablage) scheiterte bei gesperrtem Bildschirm, Nachweis im Gesamtlauf offen. Drei README-Bilder entstehen. Journeys +9 (davon 1 in Job 01), alte Fälle -15; sechs Fälle an 210, 211, 212, 215, 217 übergeben.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel` (Journey 02 beendete-nachlesen), dazu „Rot sehen“ für die Zwischenablage-Journeys. Deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).

- 2026-12-14, Orchestrator: Nach dem Merge von origin/main (5791be685) ist der Job im vollen Lauf rot (Rückfrage zu parallelen Schreibern, Strg+Umschalt+R, Markdown-Vorschau u. a. aus main). Zurück in die Bauspalte, Kriterium „E2E grün“ wieder offen; Nachzug in 58.

- 2026-12-15, Orchestrator, Stand 24ac7fdac (main gemergt, testing/56–58 gemergt): `npm run test:e2e:parallel` grün ohne Wiederholung (fake 139 bestanden, 1 übersprungen; real 31, sprache 1, englisch 1; 466 s). `quality:change -- --base origin/main` ohne Befund. `npm run check`: Tests grün (13423), scheitert nur in `fallow health` an `src/renderer/src/components/frame/EnvironmentView.vue:224` (Template, kognitiv 16), Datei gegenüber origin/main unverändert, also aus main. Darum bleibt das Kriterium mit `npm run check` offen.
