---
stage: verify
---

# 42: E2E Job 05 „Agenten Kontext geben“ als Journeys (Pilot)

**Früher:** `technik/206`

**What to build:** Die Fälle aus 12-datei-aufs-terminal, 30-ziehen-in-shell unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/05-agenten-kontext-geben/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 41

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 05. Eigene Dateien: 12-datei-aufs-terminal, 30-ziehen-in-shell.

Pilot: Nach Schritt 2 des Rezepts (`job.md` mit Use Cases) hält das Ticket an, setzt `**Status:** ready-for-human — job.md zur Freigabe` und baut erst nach der Zustimmung des Nutzers weiter. Die Journeys werden das Beispiel im Rezept.

## Abnahmekriterien

- [x] Der Nutzer hat `job.md` mit den Use Cases freigegeben (Datum unter `## Comments`).
- [x] `tests/e2e/jobs/05-agenten-kontext-geben/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [x] Das Rezept `docs/howto/e2e-journey.md` nennt eine Journey dieses Jobs als Beispiel.
- [x] `MINIMAP_E2E_GREP='Agenten Kontext geben' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Bestandstabelle (14. Dezember 2026, vor der Freigabe von `job.md`)

Kategorien: **1** Schritt einer Journey; **2** gehört nach unten, der Test ist neu zu schreiben (vor dem Löschen); **3** gestrichen, eine Journey oder ein bestehender Test prüft dasselbe (Datei:Zeile selbst nachgesehen). Use Cases und Journeys: `tests/e2e/jobs/05-agenten-kontext-geben/job.md`. Fälle zusammengesetzter `test(…)` stehen als Teilzeilen.

**`12-datei-aufs-terminal.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 12-a „fügt den Pfad ins Terminal im Vollbild ein, ohne abzuschicken“ | 12:106 | | |
| · Kachel im Raster nimmt nichts | 12:112 | 1 | UC 1 „Datei und Ordner stehen als @pfad in der Eingabe der Session, ohne Enter“, Schritte 2 und 6 |
| · `dragover` wird abgefangen | 12:119 | 3 | dieselbe Journey, Schritt 4 (ohne Abfangen kein Drop); `file-drag.test.ts:125` |
| · `README.md` ziehen: `@README.md `, Tastatur im Terminal | 12:120 | 1 | UC 1, Schritte 4 und 6 |
| · `Meine Notiz (alt).md`: Anführungszeichen | 12:127 | 3 | `tests/unit/renderer/src/terminal/mention.test.ts:17`; Bracketed Paste und kein Enter: `TerminalPane.input.test.ts:83` |
| · Ordner `docs` ziehen | 12:132 | 1 | UC 1, Schritte 5 und 6 |
| · Verweis nach außen, gefährliche Namen (Datei, Ordner) nicht ziehbar | 12:138 | 3 | `mention.test.ts:81`, `:98`, `:102` (Ordner wie Dateien: `:87`); `FileExplorer.test.ts:189` |
| · Fremdes beim Loslassen (Text, nachgemachter Zug, Adresse) | 12:149 | 3 | `file-drag.test.ts:58`, `:72`, `:142`; `tests/unit/renderer/src/terminal/clipboard-paste.test.ts:50` |
| · Ordner am äußeren Rand: keine Randzone, landet im Terminal | 12:171 | 2 neu | `tests/unit/renderer/src/components/frame/EdgeDropZones.test.ts`, describe „der äußere Rand“ (:119): Fall „nimmt keinen Ordner an“. `:78` prüft nur die Randzonen des Feldes (`PaneDropZones`) |
| 12-b „fügt über „In Session einfügen“ im Rechtsklick-Menü ein“ | 12:191 | | |
| · im Raster gesperrt, „Pfad kopieren“ da | 12:197 | 3 | `tests/unit/renderer/src/terminal/insert-target.test.ts:16`; `tests/unit/main/explorer/entry-menu.test.ts:120` |
| · Eintrag nennt die Session | 12:206 | 1 | UC 2 „README.md steht über „In „Startseite entwerfen“ einfügen“ in der Eingabe der Session“, Schritt 2; Text: `entry-menu.test.ts:84` |
| · wählen: `@README.md `, Tastatur im Terminal | 12:208 | 1 | UC 2, Schritte 3 und 4 |
| · Ordner über das Menü | 12:214 | 3 | gleiche Grenzen wie Schritt 3 von UC 2; Erwähnung des Ordners `mention.test.ts:87` |
| · Verweis nach außen, gefährlicher Name: gesperrt | 12:220 | 2 neu | `tests/unit/renderer/src/stores/terminals.test.ts`, describe „Rechtsklick-Menü eines Eintrags“ (:449): Fall „ohne Erwähnung ist Einfügen gesperrt“ (`canInsert` aus `stores/entry-menu.ts:106`); die Sperre selbst: `entry-menu.test.ts:120` |
| · Feld mit Datei aktiv: Session bleibt Ziel | 12:228 | 3 | `insert-target.test.ts:36` |
| 12-c „öffnet über „Neue Session mit Datei…“ Vorlagen und den Dialog …“ | 12:242 | | |
| · nur Dateien haben den Eintrag | 12:249 | 3 | `entry-menu.test.ts:21`; `terminals.test.ts:397`; `mention.test.ts:145` |
| · Auswahl: Titel, „Mit der Datei …“, Prompt `@pfad ` | 12:253 | 1 | UC 4 „Die Datei steht als @pfad in der ersten Nachricht der neuen Session“, Schritt 3 |
| · Liste der Vorlagen, „Keine Vorlage“ zuerst und fokussiert | 12:258 | 3 | `tests/unit/renderer/src/components/workflow/TemplatePicker.test.ts:140`, `:159` |
| · Datei hinter dem Skill, `{{datei}}` | 12:270 | 3 | `TemplatePicker.test.ts:181` |
| · Esc schließt | 12:276 | 3 | `TemplatePicker.test.ts:120` |
| · „Weiter“: Dialog „Neue Session“ mit Prompt, Startordner, Modell | 12:280 | 1 | UC 4, Schritte 4 und 5 |
| · „Keine Vorlage“ + „Weiter“: `@README.md ` | 12:293 | 3 | `TemplatePicker.test.ts:201` |
| 12-d „nimmt bei „Neue Session mit Datei…“ alle markierten Dateien … mit“ | 12:304 | 3 | `FileExplorer.selection.test.ts:166`, `:197`, `:210`; `terminals.test.ts:426`; `entry-menu.test.ts:90`; `mention.test.ts:122`, `:127`, `:131`; `TemplatePicker.test.ts:175` |
| 12-e „fügt mit Strg+V Text ein und macht mit Umschalt+Enter eine neue Zeile“ (nur Windows) | 12:375 | anderer Job | Job 03 „Mit einer Session arbeiten“, 45: Tippen in die Session, kein Pfad |
| 12-f „fügt mit Strg+V Bild, Dateien und nichts Einfügbares richtig ein (T14)“ (nur Windows) | 12:403 | | |
| · Bild → Alt+V | 12:421 | 1 | UC 3 „Kopiertes Bild und kopierte Dateien kommen mit Strg+V bei der Session an“, Schritt 2 |
| · Dateien → Pfade mit Anführungszeichen | 12:426 | 1 | UC 3, Schritt 3 |
| · nichts Einfügbares: Hinweis „Nichts zum Einfügen“, nichts gesendet | 12:438 | 2 neu | `tests/unit/renderer/src/components/terminal/TerminalPasteNotice.test.ts` (neu, es gibt keinen Test der Komponente); Entscheidung schon unten: `clipboard-paste.test.ts:32`, `tests/unit/main/adapters/electron/clipboard-paste.test.ts:54` |
| 12-g „fügt mit Rechtsklick einmal ein und meldet die rechte Taste nicht im Mausmodus (T14)“ (nur Windows) | 12:452 | anderer Job | Job 03, 45: Maus und Zwischenablage beim Tippen |

**`30-ziehen-in-shell.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 30-a „im Feld: Datei und Ordner aus dem Baum als absoluter Pfad, ohne Enter“ | 30:55 | 1 | UC 5 „Datei und Ordner stehen als absolute Pfade in der Eingabezeile der Shell“ |
| 30-b „in der Kachel im Raster: nimmt den Ordner an“ | 30:76 | 2 neu | `tests/unit/renderer/src/components/terminal/ShellTerminal.drop.test.ts`: Fall „in der Kachel: Ordner aus dem Baum, ohne Tastatur“ neben `:121` (dort nur Dateien von außen); dieselbe Grenze wie UC 5, darum kein Abzweig |
| 30-c „am Rand des Feldes öffnet eine Datei daneben, die Shell bekommt nichts“ | 30:90 | anderer Job | Job 06 „Nebeneinander arbeiten“, 47 |
| 30-d „eine beendete Shell nimmt nichts an“ | 30:110 | 3 | `ShellTerminal.drop.test.ts:131`; `file-drag.test.ts:214` |

**Neue Session mit Datei…:** Job 05, weil die Job-Story wörtlich passt: Der Nutzer übergibt einer (neuen) Session eine Datei, ohne den Pfad zu tippen; Job 07 startet Sessions an Tickets.

**Was in `tests/e2e/fake/` stehen bleibt** (bis die Tickets der anderen Jobs sie übernehmen):

- `12-datei-aufs-terminal.e2e.mjs` behält nur 12-e und 12-g (Job 03, 45). Der Name bleibt, damit die Übergabe in 45 ihn findet. Es bleiben `runInBackground`, `received`, `attachStarted`, `tile`, `terminal`, `agents`; es fallen `spaced`, `hostile`, `hostileFolder`, `outside`, `tryFileSymlink`, `acceptsDrag`, `settle`, `execFileSync`, `mkdir`/`rmdir` und `beforeAll`/`afterAll` für diese Dateien.
- `30-ziehen-in-shell.e2e.mjs` behält nur 30-c (Job 06, 47), mit `bufferText`, `fileRow`, `settle`, `newShell`; `quoted` und `backToGrid` fallen.

Übergaben an 45 (12-e, 12-g) und 47 (30-c) stehen noch aus; sie kommen nach der Freigabe in deren `## Comments`.

### Freigabe (14. Dezember 2026)

Der Nutzer hat `job.md` am 14. Dezember 2026 freigegeben und die vier Empfehlungen angenommen: „Neue Session mit Datei…“ bleibt in Job 05; Use Case 4 endet im Dialog „Neue Session“; Menü und Strg+V sind eigene Use Cases; die Shell bleibt in Job 05.

### Rot sehen (14. Dezember 2026)

Je Journey eine Wirkung im Produkt kurz zurückgenommen, mit `npm run build:e2e` gebaut, `MINIMAP_E2E_GREP='Agenten Kontext geben'` gelaufen, danach `src/` zurückgesetzt (`git status` unter `src/` leer).

| Journey | Zurückgenommen | Scheiternder Schritt |
| --- | --- | --- |
| UC 1 „Datei und Ordner stehen als @pfad in der Eingabe der Session, ohne Enter“ (6 Schritte) | `insert(text)` in `composables/use-terminal-drop.ts` | 4 „README.md aufs Terminal ziehen“ (`toBeFocused`) |
| UC 2 „README.md steht über „In „Startseite entwerfen“ einfügen“ in der Eingabe der Session“ (4) | `insertText(…)` in `entryInsertChosen`, `stores/entry-menu.ts` | 4 „Mitschrift: @README.md als Eingefügtes, ohne Enter“ |
| UC 3 „Kopiertes Bild und kopierte Dateien kommen mit Strg+V bei der Session an“ (3, nur Windows) | `api.terminal.write` für ein Bild in `TerminalPane.vue` | 2 „Bild in die Zwischenablage legen, Strg+V“ |
| UC 4 „Die Datei steht als @pfad in der ersten Nachricht der neuen Session“ (5) | `mention` in `entryNewSessionChosen`, `stores/entry-menu.ts` | 3 „„Neue Session mit Datei…“ wählen“ (Prompt) |
| UC 5 „Datei und Ordner stehen als absolute Pfade in der Eingabezeile der Shell“ (5) | `terminal.paste(text)` in `ShellTerminal.vue` | 5 „Puffer der Shell: beide Pfade in einer Eingabezeile“ |

Die vier Tests der Kategorie 2 waren mit zurückgenommener Wirkung rot: `EdgeDropZones.test.ts` (Ordner am äußeren Rand), `stores/terminals.test.ts` (Einfügen ohne Erwähnung gesperrt), `ShellTerminal.drop.test.ts` (Ordner auf der Kachel), `TerminalPasteNotice.test.ts` (Hinweis „Nichts zum Einfügen“).

Geänderte gemeinsame Datei: `tests/e2e/run.mjs` (`minimumPassed.fake`). `shared.mjs`, `driver.mjs` und `fixtures.mjs` bleiben unverändert.

### E2E-Läufe (14. Dezember 2026, Windows)

- `MINIMAP_E2E_GREP='Agenten Kontext geben' node tests/e2e/run.mjs --stage=fake`: 5 bestanden, 0 übersprungen, 0 gescheitert, 43 s, alle Journeys nacheinander in einem Profil.
- Voller Lauf `node tests/e2e/run.mjs --stage=fake`: 215 bestanden, 1 übersprungen, 0 gescheitert, 17,1 min. Ein erster voller Lauf scheiterte an vier Journeys: Die Seitenleiste stand nach den Fällen davor auf „Work“; die Journeys öffnen jetzt den Reiter „Dateien“ selbst.
- `minimumPassed.fake` in `tests/e2e/run.mjs`: 193 (90 % von 215, abgerundet); unter `--shard=i/3` je Teil 64.

- 2026-12-14, Orchestrator: gebaut in Welle 2, Prüfung am Ende. Commits dbfa95916 bis b07634b8b. Voller Fake-Lauf 215 bestanden, 1 übersprungen, 0 gescheitert (Windows); gezielt 5/5; check:fast grün. `npm run check` folgt in der Gesamtprüfung.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel`, dazu „Rot sehen“ für die Zwischenablage-Journeys. Deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.
  - Offen außerdem: Freigabe von `job.md` durch den Nutzer (Datum fehlt).

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).
