---
stage: build
---

# 52: E2E Job 11 „Eine Shell nutzen“ als Journeys

**Früher:** `technik/216`

**What to build:** Die Fälle aus 25-shell-neuladen, 26-shell-ende-schliessen, 27-shell-rueckfragen, 28-shell-oeffnen, 31-shell-start-widerrufen unter `tests/e2e/fake/` werden zu Journeys in `tests/e2e/jobs/11-eine-shell-nutzen/`, nach unten verschoben oder gestrichen.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Job-Story und Spalte „heute“: Job-Katalog der Strategie, Job 11. Eigene Dateien: 25-shell-neuladen, 26-shell-ende-schliessen, 27-shell-rueckfragen, 28-shell-oeffnen, 31-shell-start-widerrufen.

## Abnahmekriterien

- [x] `tests/e2e/jobs/11-eine-shell-nutzen/job.md` enthält die Job-Story, die Use Cases mit Auslöser und Ergebnis und je Use Case die Titel seiner Journeys.
- [x] Unter `## Comments` steht die Bestandstabelle: jeder Fall der eigenen Dateien → 1 (Journey), 2 (nach unten) oder 3 (streichen) → Ziel. Fälle, die zu einem anderen Job gehören, liegen als Journey in dessen Ordner, wenn es ihn schon gibt; sonst bleiben sie unter `tests/e2e/fake/` stehen, und der Kommentar im Ticket dieses Jobs nennt sie als seine Fälle.
- [x] Jeder Use Case hat eine Journey für den Hauptweg, höchstens drei Abzweige über eine andere Grenze, jede Journey höchstens zwölf Schritte mit je einem `expect`.
- [x] Für jeden Fall der Kategorie 2 gibt es den Unit- oder Komponententest unter dem Pfad aus der Tabelle.
- [x] Für jede Journey ist „Rot sehen“ (Schritt 7 des Rezepts) gemacht; der scheiternde Schritt steht in der Tabelle.
- [x] Die eigenen Fälle unter `tests/e2e/fake/` sind gelöscht, auch solche, die andere Tickets unter `## Comments` an dieses übergeben haben. `minimumPassed.fake` in `tests/e2e/run.mjs` ist eine Untergrenze mit Puffer: die Zahl der im Lauf bestandenen Fälle und Journeys, abgerundet auf 90 %, damit plattformabhängig übersprungene Fälle und ungleiche Shards nicht scheitern.
- [x] Ändert das Ticket `tests/e2e/support/shared.mjs`, `tests/e2e/support/driver.mjs`, `tests/e2e/fixtures/fixtures.mjs` oder `tests/e2e/run.mjs`, steht das unter `## Comments`; solche Tickets werden nacheinander gemergt.
- [ ] `MINIMAP_E2E_GREP='Eine Shell nutzen' npm run test:e2e -- --stage=fake` und `npm run check` laufen grün.

## Comments

### Übergabe von 45 (14. Dezember 2026)

Zwei Fälle aus `tests/e2e/fake/69-terminals-ausgabe-links.e2e.mjs` gehören zu Job 11 (Shell), übergeben von 45. Der Fall für die Session ist seit 45 die Journey „Lange Ausgabe bleibt beim Lesen stehen, die umgebrochene Zeile kommt ganz in die Zwischenablage“ in `tests/e2e/jobs/03-mit-einer-session-arbeiten/`. Die Datei enthält nur noch:

- „Shell behält lange Unicode-Ausgabe beim Scrollen und kopiert die umgebrochene Auswahl“, `69-terminals-ausgabe-links.e2e.mjs:88` (vorher die Schleife `:90` mit `Shell` und `Session`)
- „die Shell öffnet Web-Links und zeigt normale Dateipfade als Text“, `69-terminals-ausgabe-links.e2e.mjs:146` (vorher `:171`)

Sind beide eingeordnet, fällt die Datei weg.

### Bestandstabelle (14. Dezember 2026)

Kategorien: **1** Schritt einer Journey; **2** gehört nach unten, Test neu geschrieben (vor dem Löschen); **3** gestrichen, eine Journey oder ein bestehender Test prüft dasselbe (Datei:Zeile selbst nachgesehen); **anderer Job** bleibt unter `tests/e2e/fake/` mit Übergabe. Use Cases und Journeys: `tests/e2e/jobs/11-eine-shell-nutzen/job.md`. Zeilen der alten Dateien wie auf dem Stand `3318d54fd`; Unit-Tests unter `tests/unit/`.

**`25-shell-neuladen.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 25-a „Neuladen mit laufender Shell“ | 25:23 | | |
| · Umbenennen über ⋯ „Terminal umbenennen“, Name im Hauptprozess | 25:29 | 1 | UC 3 „Die benannte Shell läuft durch das Neuladen weiter, ohne Rückfrage und ohne Lücke in der Ausgabe“, Schritte 2, 3 und 5 |
| · `ticken`, Neuladen | 25:37 | 1 | UC 3, Schritte 4 und 5 |
| · eine Kachel mit dem Namen | 25:46 | 1 | UC 3, Schritt 5 |
| · langer Name gekürzt, Knöpfe rechts in einer Reihe | 25:49 | 1 | UC 3, Schritt 6 (Layout misst nur das echte Fenster, happy-dom nicht) |
| · „offen“, „in der Anordnung“ | 25:68 | 3 | `renderer/src/components/terminal/ShellTile.test.ts:14`, `:30`; `renderer/src/stores/shells.test.ts:80` |
| · kein zweiter Prozess (`kept` = 1) | 25:70 | 1 | UC 3, Schritt 11 (die alte Nummer ist dieselbe); `main/terminal/terminals.shell.test.ts:297`, `:134` |
| · Zeile im Reiter „Sessions“ | 25:72 | 3 | `renderer/src/components/sessions/SessionTree.shells.test.ts:82`; nach dem Neuladen `stores/shells.test.ts:233` |
| · Tabelle: Shell als Zeile, Kachel behält ihr Terminal; zurück zu Karten | 25:76 | 2 neu | `renderer/src/components/sessions/SessionOverview.shells.test.ts` (neu, es gab keinen Test von `SessionOverview`) |
| · Hover über „Neue Session“ in der Tabelle färbt die Zeile nicht | 25:83 | 3 | ohne Ersatz: reine Gestaltung der Karte „Neue Session“, kein Job 11 und keine Grenze; `:hover` misst happy-dom nicht (Abweichung, siehe unten) |
| · Ausgabe von vorher, das Programm lief weiter, keine Lücke | 25:92 | 1 | UC 3, Schritt 7 |
| · im Feld ^C hält das Programm an | 25:98 | 1 | UC 3, Schritte 9 und 10 (über die Tastatur statt über die API) |
| · neue Shell der neuen Seite mit Vorsatz, keine Nummer doppelt | 25:106 | 1 | UC 3, Schritt 11; Logik `stores/shells.test.ts:242`, `renderer/src/terminal/shell-facts.test.ts:75` |

**`26-shell-ende-schliessen.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 26-a „`exit` mit Code 0: Kachel und Feld verschwinden“ | 26:32 | 1 | UC 2 „`exit 3` lässt die Shell „beendet (Code 3)“ stehen, „Neu öffnen“ startet eine neue, `exit` nimmt sie mit“, Schritte 6 und 7 |
| 26-b „`exit 3`: … „Neu öffnen“ an derselben Stelle, ✕ entfernt“ | 26:41 | | |
| · „beendet (Code 3)“, Ausgabe lesbar | 26:48 | 1 | UC 2 Abzweig, Schritte 2 und 3 |
| · „Neu öffnen“ und „Feld schließen“ in der Kopfzeile | 26:49 | 3 | `ShellTile.test.ts:133`, `:82` |
| · „Neu öffnen“: neue Shell im selben Feld, die alte vergessen | 26:55 | 1 | UC 2 Abzweig, Schritte 4 und 5 |
| · beendete Kachel: „Neu öffnen“, ✕ entfernt sie | 26:68 | 3 | `ShellTile.test.ts:160`, `:178`; `stores/shells.test.ts:451` |
| 26-c „✕ schließt das Feld; „Terminal schließen“ … ohne laufendes Programm“ | 26:78 | 1 | UC 2 „✕ schließt nur das Feld, „Terminal schließen“ beendet die Shell“ |
| 26-d „„Feld schließen“ (Strg+Umschalt+W) lässt die Shell offen“ | 26:99 | 3 | dieselbe Wirkung wie ✕ in UC 2, Schritt 2; Kürzel `renderer/src/frame/go-commands.test.ts:53`, Shell bleibt `ShellTile.test.ts:108` |

**`27-shell-rueckfragen.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 27-a „Beenden nennt die Terminals im Titel, Fokus auf „Abbrechen“ …“ | 27:77 | 1 | UC 4 „Beenden nennt das Terminal mit laufendem Programm; „Abbrechen“ lässt Fenster und Programm“ |
| 27-b „Schließen des Fensters fragt; „Abbrechen“ lässt Fenster und Shell“ | 27:92 | 1 | UC 4 Abzweig „Schließen des Fensters fragt; „Abbrechen“ lässt Fenster und Programm“ |
| 27-c „ein Wechsel der Umgebung … fragt vor dem Öffnen; „Abbrechen“ öffnet nichts“ | 27:106 | 1 | UC 4 Abzweig „Ein Wechsel der Umgebung fragt vor dem Öffnen nur mit laufendem Programm; „Fenster schließen“ öffnet ohne zweite Frage“, Schritte 2 bis 4 |
| 27-d „„Fenster schließen“ beim Wechsel öffnet die Umgebung … ohne zweite Frage“ | 27:126 | 1 | derselbe Abzweig, Schritte 5 und 6 |
| 27-e „ohne laufendes Programm schließt ein Wechsel … ohne Rückfrage“ | 27:141 | 1 | derselbe Abzweig, Schritte 7 und 8 (zurück nach Nordlicht aus Westlicht mit einer Shell ohne Programm) |
| 27-f „Neuladen fragt nicht nach Terminals; das Programm läuft weiter“ | 27:157 | 1 | UC 3, Schritte 4, 8 und 10 (`warten` läuft durch das Neuladen) |

**`28-shell-oeffnen.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 28-a „„Neues Terminal“ öffnet eine Shell im Vollbild mit Fokus, Kopfzeile und Kachel hinter den Sessions“ | 28:37 | | |
| · Knopf „Neues Terminal“, Titel `Terminal · Nordlicht`, „offen“ | 28:41 | 1 | UC 1 „„Neues Terminal“ öffnet eine Shell im Projektordner mit der Tastatur darin, ihre Kachel steht im Raster“, Schritte 1 und 2 |
| · Shell und Startordner in der Kopfzeile, voller Pfad im Tooltip | 28:49 | 3 | `ShellTile.test.ts:82`; relativ `stores/shells.test.ts:174` |
| · kein „Terminal wird verbunden“ mehr, Tastatur in der Shell | 28:53 | 1 | UC 1, Schritt 3; „verbunden“ `renderer/src/components/terminal/ShellTerminal.test.ts:110` |
| · `pwd`, `env TERM`, `env CLAUDECODE`, Bild `shell-vollbild` | 28:58 | 1 | UC 1, Schritte 4 und 5 (die Umgebung setzt in der E2E `tests/fakes/platform.ts:318`; echt `main/adapters/platform/shell-launch.test.ts:109`, `:125`, `:158`) |
| · Kachel als letzte, „offen“, Bild `shell-kachel` | 28:67 | 1 | UC 1, Schritte 6 und 7; Reihenfolge `stores/shells.test.ts:61` |
| · „in der Anordnung“, ohne Ort | 28:72 | 3 | `ShellTile.test.ts:14`, `:30` |
| · Zähler der Sessions bleiben | 28:75 | 3 | `stores/shells.test.ts:184` |
| · Klick auf die Kachel: ihr Feld, keine zweite Shell, Tastatur | 28:80 | 1 | UC 1, Schritte 8 und 9 |
| 28-b „das leere Feld bietet „Neues Terminal“; die Shell füllt genau dieses Feld“ | 28:86 | 3 | dieselben Grenzen wie UC 1; `renderer/src/components/frame/EmptyPane.test.ts:43`, `stores/shells.test.ts:53` |
| 28-c „misst die Ausgabe einer Shell unter Last …“ | 28:101 | anderer Job | 54 (Eigenschaft: Last, 5 MB Ausgabe) |
| 28-d „neu laden mitten in einer angehaltenen Flut …“ | 28:186 | anderer Job | 54 (Eigenschaft: Last und Helfer unter Windows) |
| 28-e „hält eine Shell ohne Ende aus (wie yes) …“ | 28:226 | anderer Job | 54 (Eigenschaft: Last, Speicher) |

**`31-shell-start-widerrufen.e2e.mjs`**

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 31-a „„Terminal schließen“ widerruft auch einen noch geprüften Startordner (terminal/71)“ | 31:9 | | |
| · „Terminal hier öffnen“ im Rechtsklick-Menü von `src` | 31:13 | 1 | UC 1 Abzweig „„Terminal hier öffnen“ am Ordner src startet die Shell in src“ |
| · Schließen, während der Ordner noch geprüft wird: keine Shell | 31:21 | 3 | `main/ipc/routes/shell.test.ts:286` (`close` und `forget` widerrufen vor der Prüfung) |

**`69-terminals-ausgabe-links.e2e.mjs`** (übergeben von 45)

| Fall | Datei:Zeile | Kat. | Ziel |
| --- | --- | --- | --- |
| 69-a „Shell behält lange Unicode-Ausgabe beim Scrollen und kopiert die umgebrochene Auswahl“ | 69:88 | 1 | UC 5 „Lange Ausgabe bleibt beim Lesen stehen, die umgebrochene Zeile kommt ganz in die Zwischenablage“ |
| 69-b „die Shell öffnet Web-Links und zeigt normale Dateipfade als Text“ | 69:146 | 1 | UC 5 Abzweig „Ein Web-Link öffnet im Browser, ein Dateipfad bleibt Text“ (statt `pause(150)` ein zweiter Klick auf die Adresse als Anker) |

**Was in `tests/e2e/fake/` stehen bleibt:** `28-shell-oeffnen.e2e.mjs` behält nur 28-c, 28-d und 28-e (54) mit `screenOf` und `shellIds`; der Name bleibt, damit die Übergabe ihn findet. 25, 26, 27, 31 und 69 sind gelöscht.

**Entscheidungen:**

- Die Rückfragen (27) bleiben in Job 11, obwohl Job 12 „Nichts verlieren“ nahe liegt: Der Katalog der Strategie gibt 27 dem Job 11, der Auslöser ist das Programm in der Shell, und Job 12 hat noch keinen Ordner.
- 28-c bis 28-e sind Last ohne eigenen Auslöser des Nutzers; die Strategie nennt „5 MB Ausgabe“ ausdrücklich unter den Eigenschaften.
- Use Case 4 hat einen Hauptweg und zwei Abzweige über je eine eigene Grenze: Beenden der App, Schließen des Fensters, Ordnerwahl mit neuem Fenster. 27-c bis 27-e sind eine Journey: hin nach Westlicht mit Programm, zurück ohne.
- Abweichung: Der Hover-Hintergrund der Karte „Neue Session“ in der Tabelle (25:83) hat keinen Ersatz. Er gehört nicht zu Job 11, überquert keine Grenze, und happy-dom wertet `:hover` nicht aus; ein Test, der nie rot wird, wäre wertlos.

### Rot sehen (14. Dezember 2026)

Je Journey eine Wirkung im Produkt kurz zurückgenommen, mit `npm run build:e2e` gebaut und gelaufen, danach `src/` zurückgesetzt (`git status` unter `src/` leer) und neu gebaut. Vier Läufe:

1. Neun Wirkungen zugleich, je an einer anderen Stelle. Nach der Journey zur Rückfrage beim Beenden (gescheitert an Schritt 3) blieb die Rückfrage offen, der Rahmen `nordlicht()` beendete mit ihr die App, die übrigen Journeys starteten nicht mehr (zwei liegen gebliebene Electron-Prozesse dieses Laufs von Hand beendet). Seitdem wählt `afterEach` in `ausgangslage.mjs` bei einer offenen Rückfrage „Abbrechen“.
2. Die übrigen acht Wirkungen ohne die Rückfrage beim Beenden: 2 bestanden (UC 1 Hauptweg, UC 4 Hauptweg, beide ohne Eingriff), 8 gescheitert, jede an ihrem Schritt.
3. UC 1 Hauptweg allein (Fokus): gescheitert an Schritt 3.
4. UC 4 Abzweig Wechsel allein (`!count ||` in `mayCloseShells`, `main/app/compose.ts`, für den Rückweg ohne Programm): gescheitert an der Prüfung „keine Frage des Systems“, die seitdem in Schritt 8 steht (vorher ein eigener Schritt 9).

| Journey (Schritte) | Zurückgenommen | Scheiternder Schritt |
| --- | --- | --- |
| UC 1 „„Neues Terminal“ öffnet eine Shell im Projektordner …“ (9) | `terminal.focus()` in `activate`, `ShellTerminal.vue` | 3 „Die Shell meldet sich, die Tastatur ist in ihr“ |
| UC 1 Abzweig „„Terminal hier öffnen“ am Ordner src startet die Shell in src“ (5) | `folder` in `api.shell.open`, `ShellTerminal.vue` | 5 „`pwd` tippen, Enter: die Shell läuft in src“ |
| UC 2 „✕ schließt nur das Feld, „Terminal schließen“ beendet die Shell“ (7) | `api.shell.close` in `close`, `stores/shells.ts` | 7 „Der Hauptprozess hält keine Shell mehr“ |
| UC 2 Abzweig „`exit 3` lässt die Shell „beendet (Code 3)“ stehen …“ (7) | `api.shell.forget` in `reopen`, `stores/shells.ts` | 5 „Eine neue Shell meldet sich; die alte hat der Hauptprozess vergessen“ |
| UC 3 „Die benannte Shell läuft durch das Neuladen weiter …“ (11) | `api.shell.rename` in `rename`, `stores/shells.ts` | 5 „Neu laden: die Kachel trägt den Namen“ |
| UC 4 „Beenden nennt das Terminal mit laufendem Programm …“ (5) | `focusCancel` der Rückfrage beim Beenden, `main/quit/quit-question.ts` | 3 „Die Rückfrage hat den Fokus auf „Abbrechen““ |
| UC 4 Abzweig „Schließen des Fensters fragt …“ (4) | `mayCloseShells` beim Schließen, `main/windows/windows.ts` (`false` ohne Frage) | 2 „Fenster schließen“ |
| UC 4 Abzweig „Ein Wechsel der Umgebung fragt vor dem Öffnen nur mit laufendem Programm …“ (8) | `mayCloseShells` beim Wechsel, `main/environment/open-environment.ts`; im Lauf 4 `!count` in `main/app/compose.ts` | 2 „Datei › Ordner öffnen …, Westlicht wählen“ (Nordlicht schloss ohne Frage); Lauf 4: 8 „Nordlicht wählen: ohne Rückfrage“ |
| UC 5 „Lange Ausgabe bleibt beim Lesen stehen …“ (6) | `api.clipboard.writeText` beim Kopieren, `ShellTerminal.vue` | 6 „Strg+C“; nicht beweiskräftig, siehe unten |
| UC 5 Abzweig „Ein Web-Link öffnet im Browser, ein Dateipfad bleibt Text“ (7) | Rückruf von `WebLinksAddon`, `ShellTerminal.vue` | 4 „Klicken: der Browser bekommt die Adresse“ |

Der Komponententest der Kategorie 2 war mit zurückgenommener Wirkung rot: `SessionOverview.shells.test.ts` (Shell-Kacheln in der Tabelle nicht eingehängt).

**Zwischenablage:** In allen Läufen war der Bildschirm gesperrt (`LogonUI` lief, `Set-Clipboard` scheiterte mit „Der angeforderte Clipboard-Vorgang war nicht erfolgreich.“). UC 5 „Lange Ausgabe …“ scheiterte darum auch ohne Eingriff an Schritt 6; grün ist sie noch nicht gesehen, und ihr Rot sagt nichts. Bei entsperrtem Bildschirm nachholen: `MINIMAP_E2E_GREP='Ausgabe der Shell nutzen' node tests/e2e/run.mjs --stage=fake`.

Gemeinsame Dateien: keine geändert (`shared.mjs`, `driver.mjs`, `fixtures.mjs`, `run.mjs` unverändert; `minimumPassed` setzt der Orchestrator).

### E2E-Läufe (14. Dezember 2026, Windows)

- Job, grün (`MINIMAP_E2E_GREP='Eine Shell nutzen' node tests/e2e/run.mjs --stage=fake`), dreimal, zuletzt mit dem Stand des Commits: je 9 bestanden, 0 übersprungen, 1 gescheitert (UC 5 Hauptweg, Zwischenablage bei gesperrtem Bildschirm), 1,3 min Playwright (80 bis 140 s mit Start).
- Use Case 4 allein nach dem Umbau des Wechsels: 3 bestanden, 0 gescheitert, 24 s.
- Rot sehen: Lauf 1 0 bestanden, 7 gescheitert (3 an ihrem Schritt, 4 beim Start der App), 3 nicht gelaufen; Lauf 2 2 bestanden, 8 gescheitert, 3,4 min; Lauf 3 und 4 je 1 gescheitert.
- `node tests/e2e/run.mjs --stage=fake --files=28` (was in `28-shell-oeffnen.e2e.mjs` bleibt): 3 bestanden, 0 übersprungen, 0 gescheitert, 44 s.
- Journeys neu: 10. Alte Fälle entfernt: 16 (25: 1, 26: 4, 27: 6, 28: 2, 31: 1, 69: 2); 3 bleiben für 54.

- 2026-12-14, Orchestrator: gebaut in Welle 3, Prüfung am Ende. Commits 26e03511e bis 4ed1dadd1. Gezielt 9 von 10 grün; UC 5 Hauptweg (Zwischenablage) scheiterte bei gesperrtem Bildschirm, grün und rot sehen offen. Journeys +10, alte Fälle -16; 28-c bis 28-e an 54.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel` (Journey 11 ausgabe-der-shell), dazu „Rot sehen“ für die Zwischenablage-Journeys. Deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).

- 2026-12-14, Orchestrator: Nach dem Merge von origin/main (5791be685) ist der Job im vollen Lauf rot (Rückfrage zu parallelen Schreibern, Strg+Umschalt+R, Markdown-Vorschau u. a. aus main). Zurück in die Bauspalte, Kriterium „E2E grün“ wieder offen; Nachzug in 58.

- 2026-12-15, Orchestrator, Stand 24ac7fdac (main gemergt, testing/56–58 gemergt): `npm run test:e2e:parallel` grün ohne Wiederholung (fake 139 bestanden, 1 übersprungen; real 31, sprache 1, englisch 1; 466 s). `quality:change -- --base origin/main` ohne Befund. `npm run check`: Tests grün (13423), scheitert nur in `fallow health` an `src/renderer/src/components/frame/EnvironmentView.vue:224` (Template, kognitiv 16), Datei gegenüber origin/main unverändert, also aus main. Darum bleibt das Kriterium mit `npm run check` offen.
