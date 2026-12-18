# Review: Stand nach Windows-Terminal-Plan, Architektur Phase 2 und Mehrsprachigkeit

Stand: 4. Dezember 2026, HEAD `ce85854`, Branch `codex/windows-diagnostics`. Plan dazu: [spec.md](feinschliff.md). Tickets: [issues/](../issues/).

## Wie geprüft wurde

- **Automatisch:** `npm run typecheck`, `npm run lint`, `npm test` (72 Dateien, 664 Tests grün, 7 übersprungen). Achtung: installiert war dabei `node-pty` 1.1.0, nicht die festgelegte Beta (Q1).
- **Live mit echtem `claude` 2.1.336** in `D:\Projects\test`, Build aus dem Arbeitsstand, unpaketiert: Startseite, Ordner öffnen, Schnellstart bei kaltem Hintergrund-Dienst, Start über den Dialog, Tippen, Umschalt+Enter, Strg+V mit mehreren Zeilen, Maximieren, Raster, Teilen, Teiler ziehen, Sprachwechsel. Abgebrochen, als ein E2E-Lauf Fenster darüberlegte: Beenden-Dialog und Zoom sind nicht live geprüft.
- **Fünf Code-Reviews**, jede aus einer Sicht: PTY im Hauptprozess, Terminal und Start-Ansicht in der Oberfläche, ganze App als Produkt, Architektur und Sicherheit, Tests, Paket und Doku.
- **Nicht geprüft:** macOS (kein Gerät), die paketierte App, echte Skalierung 125 % und 150 %.

Jeder Befund hat eine Nummer. Die Tickets verweisen darauf. „bestätigt“ heißt: im Code nachvollzogen oder live gesehen. „vermutet“ heißt: plausibel, nicht belegt.

## Was gut ist und bleiben soll

- Ein Rahmen vom Klick bis zum Terminal. Kopfzeile und Größe stehen, das Terminal entsteht unsichtbar in Endgröße. Zweiter Start (Dienst läuft schon) live rund 4,5 s ohne Sprung.
- Plattform als Werte, nicht als Verzweigung: `terminalKeysFor`, `terminalSizingFor`, `terminalDrawingFor`, `attachLimitFor`, je mit Test für macOS.
- Tastatur unter Windows: Strg+V, Strg+C, Umschalt+Enter, AltGr, Tottasten, IME. Live bestätigt mit `@{}[]\|~€` und Umlauten.
- Ein PTY-Helfer mit eigener Fehlergrenze, doppeltes `kill` an zwei Stellen abgefangen, eigener Code für „Verbindung verloren“.
- IPC-Vertrag je Bereich, Router mit Absender-Prüfung und Valibot, `WindowScope`, Pfad-Gefängnis im Explorer, Protokoll ohne Eingabewerte.
- Elektron-Oberfläche: `sandbox`, `contextIsolation`, keine Navigation, CSP ohne `unsafe-inline` für Skripte, kein `shell: true`.
- Tickets, die Abweichungen ehrlich notieren.

## L: Live gesehen

| Nr. | Befund | Beleg |
|---|---|---|
| L1 | **Kaltstart zeigt Zwischentext als fertiges Terminal.** Läuft der Hintergrund-Dienst noch nicht, schreibt `claude` „Starting background service…“. Das gilt als erstes Bild, die Schritte verschwinden, rund 4 s steht nur diese Zeile da. `src/shared/screen-settle.ts:22` kennt nur „Attaching“ und „Session is starting“ | bestätigt, [Bild](../assets/feinschliff/kaltstart-zwischentext.jpg) |
| L2 | Während dieser Zeit steht in der Kopfzeile „● – · App“: ein Strich als Status | bestätigt, selbes Bild |
| L3 | Kachel heißt „–“, dieselbe Session im Vollbild „Unbenannte Session“. In der Kachel stehen vier Striche: Titel, Zeile unter dem Status, vor dem Datum, unten rechts | bestätigt, [Bild](../assets/feinschliff/kachel-striche.jpg) |
| L4 | Zeile zwischen Kopfzeile und Terminal zeigt nur „–“, wenn es keine Subagents gibt | bestätigt |
| L5 | Im Aufbau erscheint oben rechts kurz ein Chip „Unbenannte Session unbekannt“ und verschwindet wieder | bestätigt |
| L6 | Dauer eines Schritts steht am rechten Rand der Fläche, weit weg vom Schritt | bestätigt, [Bild](../assets/feinschliff/schritte-kaltstart.jpg) |
| L7 | Leere Umgebung zeigt „0 braucht dich · 0 frei · 0 läuft“ und sonst nichts | bestätigt |
| L8 | Startseite beim ersten Start: Überschrift, ein Knopf, „Noch keine Umgebung geöffnet.“ | bestätigt |
| L9 | Menü „Darstellung“ zeigt „Neu laden“, „Neu laden ohne Zwischenspeicher“, „Entwicklerwerkzeuge“ | bestätigt |
| L10 | Letztes Fenster schließen beendet die App ohne Rückfrage, zwei Sessions mit Status *frei* liefen weiter. So gewollt (`quit.ts:19`), aber nirgends gesagt | bestätigt |

## T: Terminal und Start-Ansicht in der Oberfläche

| Nr. | Schwere | Befund | Wo |
|---|---|---|---|
| T1 | hoch | Kachel einer vorhandenen Session ist beim Anhängen leer, bei Fehler vor dem ersten Bild für immer | `SessionTile.vue:46-57`, `TerminalPane.vue:105-107, 431, 501` |
| T2 | hoch | „Erneut versuchen“ und „Neu verbinden“ löschen den Aufbau, den sie eben angelegt haben: `onUnmounted` der alten Ansicht läuft nach `setup` der neuen | `stores/terminals.ts:788-797`, `TerminalPane.vue:72, 415` |
| T3 | hoch | Klick auf die Schrittliste nimmt dem Terminal den Fokus. Getipptes geht verloren, nach dem Einblenden liegt der Fokus auf `body` | `StartSteps.vue:59-62, 76`, `stores/terminals.ts:756-761` |
| T4 | mittel | Vorab-Tippen hat Lücken: Strg+V vor der ID fällt weg, Rücktaste und Tab werden als Zeichen eingefügt, Pfeile und Esc überholen den Text. Unter macOS fallen Zeichen mit Wahltaste weg | `start-steps.ts:158-164`, `TerminalPane.vue:87-93, 138` |
| T5 | mittel | Schritt-Texte mischen Zeiten: laufend „Session gestartet …“, fertig „✓ Terminal wird verbunden“, gescheitert „Session gestartet gescheitert“. „Erstes Bild“ ist Jargon | `i18n/de/start.ts:17-23`, `i18n/en/start.ts:18-24` |
| T6 | mittel | Zeile „Session gefunden“ erscheint und verschwindet, die Zeilen darunter springen | `start-steps.ts:52-54, 120-125` |
| T7 | mittel | Kopfzeile wechselt im Aufbau: Name wird „Unbenannte Session“, Knöpfe erscheinen einzeln, gescheiterter Start heißt weiter „startet“ | `SessionHeader.vue:30-40, 96`, `stores/terminals.ts:725-729` |
| T8 | mittel | Endet `claude attach` vor dem ersten Bild, bleibt der echte Grund unsichtbar. Zu sehen ist nur „wurde beendet (Code 1)“ | `TerminalPane.vue:251-264` |
| T9 | mittel | Nach Absturz des PTY-Helfers muss jede Session einzeln von Hand neu verbunden werden. „Neu verbinden“ gibt es nur im Vollbild, der Knopf hat keine Klasse | `TerminalPane.vue:261-263, 433-436` |
| T10 | mittel | Nur die Größe an die PTY ist gedrosselt. Jedes Terminal passt sich weiter bei jedem Bild an. Eine Größe, die während `attach` kommt, geht verloren | `TerminalPane.vue:167-174, 279-289`, `terminals.ts:137-139` |
| T11 | mittel | `fit()` bei verlorenem WebGL-Kontext wirkt seit dem DOM-Zeichner nur noch unter macOS und ändert dort das Verhalten | `TerminalPane.vue:200-205` |
| T12 | mittel | Cascadia Mono ist eine variable Schrift, geladen ohne Gewichtsbereich: Fett wird künstlich erzeugt. Die Schrittliste lädt die Schrift nicht selbst | `terminal-font.ts:12`, `StartSteps.vue:27` |
| T13 | niedrig | Linien aus Rahmenzeichen wirken mit dem DOM-Zeichner bei 125 % gestrichelt | `terminal-look.ts:71-74`, vermutet für Vollbild |
| T14 | niedrig | Zwischenablage: Strg+Umschalt+C ohne Markierung leert sie, Bild aus dem Snipping Tool wird wohl nicht erkannt, nichts Einfügbares gibt keine Rückmeldung, andere Tastaturlayouts | `terminal-keys.ts:57-60`, `ipc/routes/clipboard.ts:12` |
| T15 | niedrig | Uhr eines Schritts zählt Wartezeit in der Schlange mit. „Dauert länger“ gilt je Schritt, nicht gesamt. Wartende Kachel zeigt ihren Text doppelt | `TerminalPane.vue:72`, `start-steps.ts:148-151`, `SessionTile.vue:51, 97` |
| T16 | niedrig | Platzhalter-Kachel der neuen Session ist ein eigenes Element vor allen Kacheln, nicht an ihrem Platz | `EnvironmentView.vue:415-428, 881-933` |
| T17 | niedrig | Vorlesen: Zustand nur als CSS-Zeichen, Abschluss wird nie angesagt, Fehler doppelt | `StartSteps.vue:78-86, 103` |
| T18 | niedrig | Schrittliste blendet über dem Terminal einer anderen Session aus | `EnvironmentView.vue:461-471, 866-872` |
| T19 | niedrig | Reste: `NewSessionState.phase` ungelesen, Schritt-Zeile dreimal formatiert, „Anhängen gescheitert“ an drei Stellen | `stores/terminals.ts:48`, `EnvironmentView.vue:255-261` |

## B: PTY im Hauptprozess

| Nr. | Schwere | Befund | Wo |
|---|---|---|---|
| B1 | mittel | Stufe „force“ kann unter der Beta den Helfer selbst beenden: `pty.pid` ist 0, bis der Prozess steht, `process.kill(0)` trifft den eigenen Prozess. Ein hängendes Terminal reißt dann alle mit (vermutet, aus dem Paket gelesen) | `windows-pty-host.ts:96`, `windows-pty-process.ts:23-25` |
| B2 | mittel | Beenden kann einen Prozess ohne Fenster zurücklassen: Nach der 5-s-Grenze feuert `will-quit` erneut, `ending` ist noch gefüllt, niemand ruft `app.quit()` | `app/compose.ts:137-152`, `terminals.ts:222-256` |
| B3 | mittel | Absturz des Helfers hinterlässt keinen Grund im Protokoll: kein `stdio`, kein `uncaughtException`, Fehler bei `write` und `resize` verschluckt | `windows-pty.ts:39, 52-54, 67`, `windows-pty-host.ts:97-99` |
| B4 | mittel | Die Beta startet den Prozess asynchron. Ein gescheiterter Start kommt als bloßes `exit`, der Zweig `open-failed` greift nicht mehr. ADR 0006 sagt, die Schnittstelle sei gleich | `windows-pty-host.ts:56-81` |
| B5 | mittel | Kein Bündeln, keine Bremse (Ticket `terminal/10`, Schritte 2 und 3). Mit DOM-Zeichner und vielen Sessions offen, nicht gemessen | `windows-pty-host.ts:68-71`, `TerminalPane.vue:245` |
| B6 | mittel | „Erste Ausgabe“ ist die DA1-Abfrage von ConPTY selbst. Sie gibt den Platz in der Schlange frei und erfüllt den Zielwert immer | `TerminalPane.vue:238-243`, `terminal-timings.ts:55-61` |
| B7 | niedrig | Ein hängender Helfer wird nie erkannt, nach 30 s scheitert nur das eine neue Terminal | `windows-pty.ts:89-93` |
| B8 | niedrig | Liste der Terminals gilt über Helfer-Generationen hinweg | `windows-pty.ts:27, 57-65` |
| B9 | niedrig | DA1: Zeitgeber wird bei `kill` nicht gelöscht, Erkennung nur mit ConPTY 1.23 gemessen | `windows-pty-da1.ts:10, 34-43` |
| B10 | niedrig | Rückfall ohne mitgeliefertes ConPTY prüft nur die DLL, nicht `OpenConsole.exe`, und lief nie echt | `windows-pty-process.ts:19-22` |
| B11 | niedrig | Umgebung: `GIT_ASKPASS` von VS Code und `TERMINAL_EMULATOR` bleiben. `stop.ts` zeigt stderr mit Steuerfolgen | `adapters/platform/win32.ts:41-54`, `stop.ts:136` |
| B12 | niedrig | `scripts/measure-terminal.mjs` und `diagnose-terminal-colors.mjs` zeigen auf `platform/windows.ts` und finden nur `claude.exe` | `measure-terminal.mjs:39-58` |

## A: Architektur und Sicherheit

| Nr. | Schwere | Befund | Wo |
|---|---|---|---|
| A1 | mittel | Keine Sperre gegen eine zweite Instanz. „Jede Session höchstens einmal offen“ gilt nur je Prozess, beide schreiben dieselben JSON-Dateien über denselben Entwurfsnamen | `json-file.ts:35-37`, kein `requestSingleInstanceLock` |
| A2 | mittel | OSC-8-Links öffnen sich, ohne dass das echte Ziel je zu sehen war. `FORCE_HYPERLINK=1` macht das zum Normalfall | `TerminalPane.vue:38-47`, `windows.ts:40-43` |
| A3 | mittel | Formate von Claude Code werden noch außerhalb von `ClaudeData` gelesen: Jobs und Einstellungen | `new-session.ts:55-101`, `claude-settings.ts` |
| A4 | mittel | Port `ClaudeCli` existiert, niemand bekommt ihn. Zwölf Dateien nutzen den alten Alias `Platform` | `resume.ts:188, 205`, `stop.ts`, `sessions/activity.ts` |
| A5 | mittel | Grenz-Regeln von ESLint schützen Ordner, die es nicht gibt (`src/main/features/*`) | `eslint.config.js:20-74, 140`, `tests/lint/grenzen.test.ts` |
| A6 | mittel | Die macOS-Hälfte von ADR 0007 lief nie auf einem Mac. Bereinigen der Umgebung gibt es nur unter Windows | `adapters/platform/darwin.ts`, `darwin-runtime.ts:17-23` |
| A7 | mittel | Windows löst `claude` bei jedem Aufruf neu auf, im Hauptprozess, alle 2 s | `adapters/platform/win32.ts:12-20, 89`, `win32-launch.ts:60-71` |
| A8 | mittel | Fehler mit Art und Katalog werden umgangen: Vergleich mit `'Installieren'`, deutscher Satz in `resume.ts:152`, blankes `Error` über IPC | `StartupHint.vue:15`, `claude-check.ts:46`, `stop.ts:129, 137` |
| A9 | mittel | Start der App hat keinen Fehlerweg: Wirft etwas in `whenReady`, bleibt ein Prozess ohne Fenster | `app/compose.ts:154-168` |
| A10 | niedrig | Verläufe bleiben für immer im Speicher | `adapters/claude-data/transcripts.ts:83, 176-185` |
| A11 | niedrig | „Im Standardprogramm öffnen“ startet auch `.exe`, `.bat`, `.lnk`, `.ps1` ohne Rückfrage | `explorer/open-entry.ts:13` |
| A12 | niedrig | Härtung: kein `setPermissionCheckHandler`, Absender ohne URL-Prüfung, Zwischenablage lesen ohne Fokus-Prüfung | `compose.ts:155`, `ipc/sender.ts:11-14`, `ipc/routes/clipboard.ts:11` |
| A13 | niedrig | Schemas locker: `count` und `size` doppelt mit verschiedenen Grenzen, keine Längen für `write.data`, `prompt`, `name` | `contract/terminal.ts:13-14`, `contract/new-session.ts:17-18` |
| A14 | niedrig | Alter Stil neben `WindowScope`: von Hand verdrahtet, Ausgabe ohne Grenze gesammelt, Abfrage-Kette endet bei einem Wurf | `stop-question.ts:40-43`, `start-terminal.ts:93-116`, `sessions/activity.ts:255` |
| A15 | niedrig | Protokoll: Ausgabe von Prozessen landet darin, Fehler der Oberfläche nicht. Abgestürzte Oberfläche wird weder gemeldet noch neu geladen. Ordner `diagnostics/` wächst | `adapters/claude-cli/index.ts:52`, `darwin.ts:246` |
| A16 | niedrig | Reste des Umzugs: Weiterleitungs-Dateien, doppelte Helfer, tote Exporte, kein Port für die PTY | `main/messages.ts`, `failed.ts`, `resume.ts:191` |
| A17 | niedrig | `sessions.history` gibt jedem Fenster jeden Verlauf | `ipc/routes/sessions.ts:63-65` |

## U: Die App als Produkt

| Nr. | Schwere | Befund | Wo |
|---|---|---|---|
| U1 | hoch | Aus dem Vollbild-Terminal kommt man mit der Tastatur nicht heraus. Kürzel gibt es nur für Neue Session und Dateisuche | `menu-template.ts:59-73` |
| U2 | hoch | Braucht eine Session den Nutzer, während das Fenster nicht vorn ist, merkt er nichts: kein Blinken in der Taskleiste, keine Zahl im Titel | `windows.ts:84` |
| U3 | hoch | Roher IPC-Fehlertext erreicht die Oberfläche: „Error invoking remote method …“ | `TerminalPane.vue:294`, `stores/sessions.ts:51`, `StartPage.vue:64, 77` |
| U4 | hoch | Erste und leere Zustände erklären nichts (L7, L8). Leerer Ordner im Explorer ist leer | `StartPage.vue:95-103`, `EnvironmentView.vue:395-435` |
| U5 | hoch | Sechs Leisten über dem Terminal, rund 240 px. Ordnername steht viermal da | `EnvironmentView.vue:613, 693, 763` |
| U6 | hoch | Raster hat immer zwei Spalten. Bei 20 Sessions zehn Reihen, kein Filter | `EnvironmentView.vue:1002` |
| U7 | mittel | Rückfrage beim Beenden: Text enthält keine Frage, „Alle beenden“ beendet nur *läuft*, kein Fortschritt (L10) | `quit.ts:19-41` |
| U8 | mittel | Vier Muster für Rückfragen und Fehler: Dialog in der App, System-Meldung, Hinweis, Banner | `stop-from-window.ts:70-74`, `open-environment.ts:28-33` |
| U9 | mittel | Drei Symbole für „Beenden“. Der Papierkorb heißt auf der Kachel „beenden“, auf der Startseite „aus der Liste entfernen“ | `StopButton.vue:40`, `SessionHeader.vue:92`, `StartPage.vue:139` |
| U10 | mittel | Schnellstart nimmt still die letzte Wahl aus dem Dialog. Die Karte zeigt nur „Mit Optionen“ | `new-session-choices.ts:24-56` |
| U11 | mittel | Dialog zeigt rohe Werte: „manual, acceptEdits, dontAsk“, daneben „Standard (auto)“ und „auto“ | `new-session-options.ts:30` |
| U12 | mittel | Bedeutung von Status und Ort lässt sich in der App nicht lernen. Beendete Session zeigt „nirgends“ | `SessionTile.vue:91, 115`, `i18n/de/status.ts:14-19` |
| U13 | mittel | Archiv ist eine Sackgasse, „Beendet“ eine nackte Liste | `ArchiveList.vue:27-29`, `EndedList.vue:38-45` |
| U14 | mittel | Deutsches Menü nutzt Mac-Wörter unter Windows („Darstellung“, „Widerrufen“, „Einsetzen“). Kein „Hilfe“, keine Version (L9) | `i18n/de/menu.ts:22-30`, `menu-template.ts:43-124` |
| U15 | mittel | Fenster: immer 1200 × 800, keine Mindestgröße, Titel nur der Ordnername | `windows.ts:15-18, 84` |
| U16 | mittel | Sprache ist die einzige Einstellung | `compose.ts:132`, `terminal-look.ts:42-45` |
| U17 | mittel | Unbenannte Sessions haben zwei Namen (L3) | `SessionTile.vue:81`, `SessionHeader.vue:40`, `SessionPicker.vue:109, 118` |
| U18 | mittel | Seite „claude fehlt“: Befehl ohne Kopieren, „im Terminal“ statt PowerShell, kein Link | `StartupHint.vue:12-23` |
| U19 | mittel | Zuletzt geöffnete Umgebung, deren Ordner fehlt: rohe Meldung, Karte bleibt | `open-environment.ts:41-51`, `StartPage.vue:73-79` |
| U20 | mittel | Mehreres geht nur per Ziehen, Zusatztaste oder Rechtsklick. Dateien aus dem Windows-Explorer aufs Terminal ziehen tut nichts | `EdgeDropZones.vue`, `explorer/context-menu.ts:36-66` |
| U21 | mittel | Datei-Vorschau fehlen die nächsten Schritte: im Editor öffnen, im Ordner zeigen, Pfad kopieren | `FilePreview.vue:186-218` |
| U22 | niedrig | Gestaltungs-Werte driften: `Menlo` und feste Farben in `MarkdownView`, Knopf ohne Klasse, elf Schriftgrößen | `MarkdownView.vue:39-61` |
| U23 | niedrig | Englische Texte holprig oder zu technisch: „First picture“, „Beside“, „Claude Code asks for itself“ | `i18n/en/*.ts` |
| U24 | niedrig | Zeitangaben lang und absolut: „04.12.2026, 05:55“ | `format.ts:11` |
| U25 | niedrig | Barrierefreiheit: Angaben in 11 px, kein `forced-colors`, Erklärungen nur im Tooltip | `SessionTile.vue:254-320` |

## Q: Tests, Paket, Doku

| Nr. | Befund | Wo |
|---|---|---|
| Q1 | **Installiert ist `node-pty` 1.1.0, festgelegt 1.2.0-beta.19.** Kein lokaler Lauf seit `f9077fe` hat den ausgelieferten Stand geprüft. Die Notiz „E2E nach Beta 59/59“ in `architecture/05` beschreibt sehr wahrscheinlich 1.1.0 | `npm ls node-pty`, `node_modules/node-pty/package.json` |
| Q2 | Für den ausgelieferten Stand (Beta, DOM-Zeichner, ein Helfer, paketiert) gibt es keine Messung. `terminal/specs/windows-terminal.md` Abschnitt 6 hat keine Spalte „Nachher“ | `terminal/specs/windows-terminal.md` |
| Q3 | GitHub Actions startet keine Läufe, PR 7 hat null Prüfungen. Kein Skript `check` als Ersatz | `testarchitektur/52`, `package.json` |
| Q4 | macOS: stark geändert (Beta, ADR 0007, Start-Ansicht, Sprachen), nie gelaufen. Ticket `terminal/12` nennt Dateien, die es nicht mehr gibt | `terminal/issues/12` |
| Q5 | `terminal/specs/windows-terminal.md` widerspricht dem Stand: E-2 „1.1.0 behalten“, Abschnitt 9 „WebGL nicht abschalten“, Abschnitt 4 nennt `platform/windows.ts` | `terminal/specs/windows-terminal.md` |
| Q6 | Umgesetzte Tickets stehen auf `ready-for-agent`: `windows-terminal` 02 bis 09, `architektur` 01, 02, 04, 10 | `.scratch/*/issues` |
| Q7 | Kriterien ohne Beleg abgehakt: „Unter macOS ändert sich nichts“ in sechs Tickets, „zeigt den Befehl wie heute“ in `sessions/28`, drei in `i18n` „nach Bauart“ | Tickets |
| Q8 | E2E: ein Fall zeitweise rot (Beenden über die Kachel). Nicht abgedeckt: Helfer-Absturz, Neu verbinden, wartende Kachel, Sprache merken, weniger Bewegung | `tests/e2e/minimap.e2e.mjs` |
| Q9 | Kein Test startet die paketierte App. `check-win-package.mjs` prüft nur, dass zwei Dateien da sind | `scripts/check-win-package.mjs` |
| Q10 | Lücken bei Unit-Tests: `stores/terminals.ts` (970 Zeilen), `terminals.ts`, Routen, `resume.ts`, `language.ts`, `explorer/entries.ts`, `fuzzy.ts` | – |
| Q11 | PR 7 ist ein Entwurf mit veralteter Beschreibung (68 Commits, „324 Unit-Tests“) | GitHub |
| Q12 | README, `docs/user-flows.md`, `docs/electron-testing.md`, Screenshots und Glossar sind veraltet | `README.md:61`, `docs/` |
| Q13 | Paket: 440 MB. Rund 35 MB doppelt, weil Pakete der Oberfläche in `dependencies` stehen. `*.pdb`, ConPTY doppelt. Firmenname „GitHub, Inc.“ | `package.json`, `electron-builder.yml` |
| Q14 | Lizenz der Schrift liegt im Quellbaum, nicht im Paket | `assets/fonts/CascadiaMono-OFL.txt` |
| Q15 | Keine `.gitattributes`, gemischte Zeilenenden in mehreren Dateien | – |
| Q16 | Zirkumflex-Bereiche bei `electron`, `@xterm/*` und dem Agent SDK, von deren Verhalten das Design abhängt | `package.json` |
