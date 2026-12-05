# Electron automatisiert testen

Recherche vom 29. November 2026, Stand der Suite 4. Dezember 2026. Die Teststrategie orientiert sich an den Grenzen zwischen Vue, Electron, Claude Code und dem Betriebssystem.

## Werkzeugvergleich

| Werkzeug | Was es prüft | Einsatz für Minimap |
| --- | --- | --- |
| WebdriverIO mit `@wdio/electron-service` | Start, Renderer, Eingaben und Fenster über ChromeDriver. Der Dienst ordnet Electron die Chromium-Version zu und bietet über CDP Zugriff auf Main und Electron-API-Mocks. | Gewählt für die Electron-Suite. Die Projektbasis verwendet WDIO 9 und Electron Service 10, dessen Paket genau diese WDIO-Hauptversion selbst verwendet. [Electron-Leitfaden](https://www.electronjs.org/docs/latest/tutorial/automated-testing) · [WDIO-Konfiguration](https://webdriver.io/docs/desktop-testing/electron/configuration) · [Paketquellcode](https://github.com/webdriverio-community/wdio-electron-service) |
| Playwright | `_electron.launch()` und `firstWindow()` für App und Renderer, `ElectronApplication.evaluate()` für Main. Der Test-Runner bietet Traces mit Aktionsschritten und DOM-Snapshots. Die Electron-API ist als experimentell dokumentiert. | Gute Alternative, wenn das Team bereits Playwright nutzt oder mit Traces arbeitet. Native Dateidialoge lassen sich per `evaluate()` auf der Main-Seite ersetzen. [Electron-API](https://playwright.dev/docs/api/class-electron) · [Trace Viewer](https://playwright.dev/docs/trace-viewer) |
| ChromeDriver direkt | WebDriver-Kommandos gegen Electron mit selbst verwaltetem Treiber, App-Start und Aufräumen. | Für bestehende Selenium-Infrastruktur denkbar. Der WDIO-Dienst übernimmt hier Treiberwahl, Lebenszyklus und Main-Integration. [Electron-Leitfaden](https://www.electronjs.org/docs/latest/tutorial/automated-testing) |
| Vitest und optional ein Renderer-Test in Chrome | Parser und Zustandslogik isoliert. Renderer-Tests in Chrome können viele Ansichten rasch prüfen, wenn die Preload-Schnittstelle durch Testdaten ersetzt wird. | Der vorhandene Vitest-Lauf prüft die Transkriptparser, das Lesen und Beobachten für die Dateivorschau, die Dateiliste und die Rangfolge der Dateisuche, die Darstellung von Markdown, auch mehrerer Texte in einem Auftrag und mit Code-Blöcken in Zeilen geteilt, das Zählen der Zeilen für die Zeilennummern, und die Auswahl der Nachrichten, die die Leseansicht noch darzustellen hat. Weitere Varianten gehören dorthin. Electron-E2E prüft, ob echte Fenster, Preload, IPC und Dateisystem zusammenspielen. [Vitest](https://vitest.dev/guide/) · [WDIO Browser-Modus](https://webdriver.io/docs/wdio-electron-service) · [Electron IPC](https://www.electronjs.org/docs/latest/tutorial/ipc) |
| Appium Mac2 | Steuert native macOS-Oberflächen mit XCTest. Installation und Rechte für den Runner kommen zusätzlich hinzu. | Eine Option, wenn ein nativer Dialog, ein Menü oder ein Systemablauf regelmäßig automatisch bedient werden muss. Für die Ordnerauswahl reicht zunächst, das Dialogergebnis zu setzen und den anschließenden IPC-Ablauf zu prüfen. [Mac2-Treiber](https://github.com/appium/appium-mac2-driver) · [WDIO Electron API](https://webdriver.io/docs/desktop-testing/electron/api-reference) |

Spectron wurde 2022 offiziell eingestellt. [Spectron-Repository](https://github.com/electron-userland/spectron)

## Befehle

| Befehl | Was er tut |
| --- | --- |
| `npm run check` | `npm ls --depth=0`, Typprüfung, ESLint, Unit-Tests (Vitest). Am Ende nennt er die übersprungenen Tests mit Grund, etwa die andere Plattform oder fehlende Rechte für Verknüpfungen. Ersatz für CI, siehe unten |
| `npm run check:full` | `check`, dann `test:e2e`, dann `build:win` mit Paketprüfung (`scripts/check-win-package.mjs`), dann `scripts/smoke-win-package.mjs`: startet die paketierte App mit frischem Profil und nachgebautem `claude`, hängt ein Terminal an und prüft, dass danach kein Prozess bleibt. Nur unter Windows |
| `npm run test:e2e` | baut die beiden Testbuilds und führt die vier Stufen der E2E aus |
| `npm run screenshots` | nur die erste Stufe, danach die vier Bilder für das README |

## Stufen der E2E

`tests/e2e/run.mjs` startet jede Stufe mit eigenem, frischem Testprofil. `--stage=<name>` führt nur eine aus, `--real-only` nur die zweite.

| Stufe | Plattform | `claude` | Prüft |
| --- | --- | --- | --- |
| `fake` | ersetzt (`tests/fakes/`) | ersetzt | die Abläufe der Oberfläche, siehe unten |
| `real` | echt, wie in der App (`compose(hostParts())`, Bau `out-e2e-real/`) | nachgebaut (`tests/fake-claude/`), vorn im `PATH`; unter Windows als `claude.cmd` wie von npm | Prüfung beim Start, neue Session über `claude --bg`, `claude attach` in der echten PTY, Eingabe kommt an, Rückfall ohne mitgeliefertes ConPTY |
| `sprache` | ersetzt | ersetzt | ohne `MINIMAP_LANGUAGE`: die im Menü gewählte Sprache bleibt über einen Neustart |
| `englisch` | ersetzt | ersetzt | Start mit `MINIMAP_LANGUAGE=en`: Startseite und Menü auf Englisch |

Die zweite Stufe kam mit Ticket `architektur/18` dazu. Nur sie nutzt node-pty wirklich; die erste läuft mit einem nachgebauten `attach` (`terminal-fixture.cjs`), das Ausgabe schreibt und Eingabe mitschreibt. `run.mjs` setzt sonst `MINIMAP_LANGUAGE=de`, damit die Sprache des Rechners nicht mitspielt.

## Was die Suite prüft

- Die Startseite zeigt das vorbereitete Beispielprojekt. Ein Klick öffnet sein Fenster. Die Sessions erscheinen in Statusreihenfolge. Dabei schließt sich die Startseite. Eine weitere Ordnerauswahl für denselben Pfad verwendet das bestehende Fenster.
- Ordner öffnen und wechseln: Abbruch und Fehler lassen das Fenster offen. „Ordner wechseln“ schließt das alte Fenster, auch wenn die gewählte Umgebung schon offen ist. Doppelklicks ergeben nur ein Fenster und eine Ordnerauswahl. Nach der letzten Umgebung kommt die Startseite erst über das Dock zurück.
- Subagents stehen mit Name und Subagent-Status in Kachel und Vollbild und ändern sich über den echten Dateiwächter. Ein Name mit HTML bleibt Text. 30 Subagents lassen das Live-Terminal der Kachel dasselbe Element in gleicher Größe.
- Eine beendete Session öffnet den tatsächlichen JSONL-Verlauf. Nachrichten beider Seiten erscheinen dort als Markdown mit Syntaxfarben, Code-Blöcke mit Zeilennummern je Block, die beim Kopieren wegbleiben, ein Link geht über das ersetzte `shell.openExternal` an den Browser, und das Fenster bleibt bei der App. Wer mitten im Verlauf liest, behält seine Stelle, während darüber Nachrichten als Markdown erscheinen; der Test hält dazu die Antworten des Arbeits-Threads an und gibt sie einzeln frei. Das Archiv zeigt die synthetisch archivierte Session.
- Im Explorer erscheint eine neu angelegte Datei über den echten Dateiwächter. Der Dialog „Neue Session“ lässt sich per Alt-Klick öffnen und per Escape schließen.
- Die Dateivorschau zeigt Markdown und Code mit Syntaxfarben aus dem Arbeits-Thread. Code, reiner Text und Markdown-Quelltext haben eine Spalte mit Zeilennummern auf Höhe der Zeilen; sie bleibt beim waagerechten Scrollen stehen und kommt nicht in die echte Zwischenablage. Gerendertes Markdown hat keine Nummern, auch nicht in Code-Blöcken. Markdown und SVG mit Skripten führen nichts aus, laden nichts aus dem Netz, und das Fenster bleibt bei der App. Die Vorschau lädt bei Änderungen neu. `shell.openPath` und `shell.openExternal` sind ersetzt, es startet kein anderes Programm.
- Die Vorschau bearbeitet Text direkt: Tippen zeigt das `*`, Cmd+S speichert (der Test löst den Menüeintrag aus, echte Tasten erreichen das Menü von macOS nicht), und der Inhalt auf der Platte stimmt, auch mit BOM, CRLF und ohne abschließenden Zeilenumbruch. Markdown ist gerendert nur lesbar, große Dateien und Binärdateien auch. Ein schreibgeschütztes Ziel meldet den Fehler und behält Text und `*`. In der geteilten Ansicht speichert nur die aktive Hälfte. Die Rückfrage „Speichern, Verwerfen, Abbrechen“ kommt bei Esc, ◀ Raster, einer anderen Datei, ✕, „Neue Session“, beim Schließen des Fensters und bei Cmd+Q (der Test ersetzt nichts, er bricht ab; die App bleibt offen). Eine Änderung von außen lädt ohne `*` still nach, mit `*` erscheint der Hinweis mit beiden Wahlen, Speichern über eine geänderte Datei fragt nach, die eigene Speicherung löst keinen Hinweis aus, und Löschen oder ein zu großer Stand behalten den Text. „Automatisch speichern“ wird über den Menüeintrag eingeschaltet, steht in `settings.json`, speichert nach einer Sekunde und beim Verlassen ohne Rückfrage, pausiert bei Konflikten und fragt nach einem Fehler beim Verlassen doch.
- Die Suche nach Dateinamen öffnet sich mit der Lupe und über den Menüeintrag mit Cmd+P, findet auch in `.git` und `node_modules`, und Enter zeigt die Datei in der Vorschau und sichtbar markiert im Baum. Esc schließt nur die Suche; über dem Terminal kommt dabei nichts in der PTY an. Über einem Dialog öffnet sie sich nicht. Echte Tastendrücke erreichen das Menü von macOS nicht, darum prüft die Suite das Kürzel am Menüeintrag.
- Eine aus dem Baum aufs Terminal gezogene Datei kommt als `@pfad` ohne Enter in der PTY an. Auf einer Kachel im Raster, nach einem gescheiterten `attach` und bei Fremdem geschieht nichts. Das Terminal hängt dafür an einem nachgebauten `attach`, das die Eingabe mitschreibt.
- Eine Datei an den linken oder rechten Rand des Hauptbereichs gezogen halbiert schon beim Ziehen die offene Session oder Datei. Loslassen öffnet die Datei in der freien Hälfte, Verlassen der Zone stellt das Vollbild wieder her. ✕ schließt eine Hälfte, „← Raster“ beide, und Tastatureingaben erreichen nur die aktive Hälfte. Ist schon geteilt, gibt es keine Randzonen. Den Teiler zwischen den Hälften zieht man stufenlos, er bleibt bei 15 % und 85 % stehen, lässt die aktive Hälfte aktiv, und das Terminal passt seine Breite an. Jede neue Teilung beginnt bei 50/50.
- Im Vollbild öffnet „Daneben“ ein Popup mit dem Raster; Esc oder ein Klick daneben schließt es. Eine Kachel an den Rand gezogen macht das Popup unsichtbar und halbiert die Ansicht, Loslassen öffnet die Session in der freien Hälfte: als Terminal bei Ort *Hintergrund*, sonst als Leseansicht. Die schon offene Session ist ausgegraut und lässt sich nicht ziehen, bei geteilter Ansicht ist der Knopf ausgegraut. Session + Session und Datei + Session gehen, die Eingabe erreicht nur die aktive Hälfte.
- „Umbenennen“: ✎ und das Rechtsklick-Menü sperren bei einer Session im Terminal mit Hinweis. Bei einer beendeten schreibt das echte Agent SDK den Titel. Im Terminal der App kommt aus Kopfzeile und Kachel genau `/rename <Name>` und ein Enter an; dafür zeigt ein nachgebautes `attach` die Eingabe so gerahmt wie claude.
- Terminal und Aufbau: Eine neue Session steht ab dem Klick in einem Rahmen, Kopfzeile und Rahmen bewegen sich nicht, die Schritte zeigen ihren Zustand, das Terminal erscheint erst, wenn das Bild steht, und vorher Getipptes kommt an. Der Start ohne Bestätigung des Ordners zeigt das Terminal von Claude Code im selben Rahmen. Eine wartende Kachel zeigt „Wartet auf Verbindung …“. Zehn und zwanzig Sessions hängen an, jede Kachel zeigt ihr Terminal mit derselben Spaltenzahl. Der Umzug zwischen Kachel und Vollbild ändert die Größe nicht. Die Farbe einer Zelle aus `claude attach` kommt an.
- Tastatur im Terminal unter Windows: Strg+V fügt Text als Eingefügtes ein, Umschalt+Enter ergibt eine neue Zeile, Umschalt+Ziehen und Strg+C kopieren. Die Kürzel aus dem Menü erreichen aus dem Vollbild-Terminal ihr Ziel, ohne dass in der PTY etwas ankommt.
- Drei Sessions geben zugleich je 5 MB aus, die Oberfläche bleibt bedienbar.
- Sprache: Umschalten im Menü wirkt ohne Neustart auf Menü und offenes Fenster, ein neues Fenster öffnet gleich in der gewählten Sprache.
- Rückfragen, Hinweise und Links: Beenden mit Rückfrage, Links im Terminal mit anderem Ziel fragen nach, Programme aus dem Projekt fragen vor dem Öffnen.

Der Testbuild der ersten Stufe unter `out-e2e/` lädt die App aus gebautem HTML, Preload und Main. Er ruft denselben Zusammenbau (`compose`) auf wie die App, aber mit Ersatzteilen aus `tests/fakes/` statt der Adapter für Plattform und Claude Code, damit der Lauf ohne Installation, Account oder Zugangsdaten auskommt. Electron erhält ein frisches `userData`- und `sessionData`-Verzeichnis. Das echte Agent SDK listet die synthetischen Sessions unter `CLAUDE_CONFIG_DIR`. Transkripte, Archiv, Dateibaum und Benutzereinstellungen liegen im selben temporären Testverzeichnis. `npm run build` und die Paketierung verwenden den regulären Einstiegspunkt. [Electron App-Pfade](https://www.electronjs.org/docs/latest/api/app#appsetpathname-path) · [Agent-SDK-Sessions](https://platform.claude.com/docs/en/agent-sdk/sessions)

## Ausführen und Screenshots aktualisieren

Mit Node.js 24 und einer Desktop-Sitzung im Projektordner ausführen. `npm ci` installiert Electron. Beim ersten E2E-Lauf lädt WDIO einen zu Electron passenden ChromeDriver.

```sh
npm ci
npm test
npm run test:e2e
npm run screenshots
```

`test:e2e` führt die Suite aus und schreibt Protokolle sowie Fehlerbilder unter `artifacts/e2e/`. `screenshots` führt dieselbe Suite aus und schreibt nach einem erfolgreichen Lauf vier PNGs nach `docs/screenshots/`. Die Aufnahmen verwenden einen Renderer-Ausschnitt von 1200 × 800 Pixeln bei Geräteskalierung 1. Die Startseite zeigt im Bild einen fiktiven Projektpfad, der Fuß der Umgebung während der Aufnahme `C:\Projekte\Nordlicht` (unter macOS `/Projekte/Nordlicht`) statt des Testordners. Mit `MINIMAP_E2E_SEEN=<datei>` schreibt die Suite je Fall jeden sichtbaren Text als JSON-Zeile in die Datei: Seiten aller Fenster, App-Menü, Kontextmenüs, Dialoge und Fenstertitel. So lässt sich die Doku gegen die laufende App lesen. Die relativen Bildlinks in der README bleiben bei einer Aktualisierung gleich. [WDIO saveScreenshot](https://webdriver.io/docs/api/browser/saveScreenshot/) · [Chromium-Emulation](https://chromedevtools.github.io/devtools-protocol/tot/Emulation/#method-setDeviceMetricsOverride) · [GitHub README](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)

## CI

**Stand 4. Dezember 2026: CI läuft nicht.** GitHub Actions legt für dieses Repository seit dem 29. November keine Jobs mehr an, auch nicht für einen minimalen Workflow. An den Workflow-Dateien liegt es nicht; der Besitzer des Repositorys muss die Einstellungen prüfen (Ticket `architektur/02`). Bis dahin laufen die Prüfungen lokal: `npm run check` und `npm run check:full`, bisher nur unter Windows. macOS prüft im Moment niemand.

Eingerichtet ist, sobald Actions wieder läuft: Typprüfung, ESLint und Unit-Tests auf `macos-15` und `windows-2025` bei jedem Push und Pull Request (Workflow „Prüfungen“, `.github/workflows/checks.yml`). Electron-E2E (`electron-e2e.yml`) bei jedem Pull Request gegen `main` und von Hand, auf GitHub unter **Actions → Electron E2E → Run workflow** oder mit `gh workflow run electron-e2e.yml --ref BRANCH`. Unter Windows prüft der Workflow auch den Aufruf einer lokalen EXE sowie ConPTY mit einem Testprozess und baut die x64-App. Die erzeugten PNGs stehen als `readme-screenshots-macos` und `readme-screenshots-windows` bereit, Protokolle und Fehlerbilder in `electron-e2e-diagnostics-macos` und `electron-e2e-diagnostics-windows`. [GitHub-Workflow manuell starten](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow) · [Workflow-Artefakte herunterladen](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts)

```sh
gh run download RUN_ID --name readme-screenshots-macos --dir artifacts/e2e/readme-screenshots-macos
```

## Fehler eingrenzen

| Symptom | Erster Prüfpunkt |
| --- | --- |
| Electron oder ChromeDriver startet nicht | ChromeDriver-Protokoll im Verzeichnis des Laufs öffnen. Nach einem Electron-Update zuerst vergleichen, welche Chromium-Version die App enthält und welche der Dienst für den Treiber gewählt hat. [ChromeDriver-Konfiguration](https://webdriver.io/docs/desktop-testing/electron/configuration#chromedriver-configuration) |
| Fenster öffnet sich, die erwartete Ansicht fehlt | Fehlerbild und Renderer-Log prüfen. Wenn der App-Text einen IPC-Fehler anzeigt, im Main-Log nach dem Kanal oder dem Fehler bei der Initialisierung suchen. [WDIO Debugging](https://webdriver.io/docs/desktop-testing/electron/debugging) |
| Electron-API-Mock reagiert nicht | Main-Inspector-Verbindung und `EnableNodeCliInspectArguments` prüfen. Einen nativen Dateidialog im Test über das Ergebnis der Electron-API steuern. [WDIO Common Issues](https://webdriver.io/docs/desktop-testing/electron/common-issues) |
| Ein Zustand erscheint sporadisch zu spät | Bei Dateiwächtern oder Polling auf das erwartete Ergebnis warten. Den Zustand eines vorherigen Falls vor einer Wiederholung zurücksetzen und den Test einzeln ausführen, um die Abhängigkeit einzugrenzen. [WDIO Auto-Waiting](https://webdriver.io/docs/autowait) |

## Stabilität und nächste Abdeckung

- Auf sichtbare Texte, Fensterhandles und Zustände warten. Für zustandsabhängige UI und Dateiwächter eignen sich wiederholende Assertions und `waitUntil`. Das Fenster über das Handle wechseln, wenn derselbe Renderer in mehreren Fenstern läuft. [Auto-Waiting](https://webdriver.io/docs/autowait) · [Fensterverwaltung](https://webdriver.io/docs/desktop-testing/electron/window-management)
- README-Bilder dokumentieren den aktuellen Stand. Ein zusätzlicher visueller Regressionstest würde bewusst freigegebene Referenzbilder vergleichen. Dafür eine feste Plattform, Fenstergröße und Geräteskalierung verwenden und Schriftarten sowie variable Inhalte berücksichtigen. macOS und Windows können identische HTML-Ansichten unterschiedlich rendern. [WDIO Visual Testing](https://webdriver.io/docs/visual-testing)
- Für Dialogfehler und CLI-Statuswechsel weitere synthetische Antworten ergänzen. Für weitere Fälle mit PTY-Eingabe, ANSI-Ausgabe und Größenänderungen einen deterministischen lokalen Prozess unter `node-pty` verwenden. Für den Lebenszyklus echter Claude-Sessions, Finder-Dialoge und Fensterfokus auf dem Zielsystem einen kleinen macOS-Smoke-Test einplanen. [Electron Native Node Modules](https://www.electronjs.org/docs/latest/tutorial/using-native-node-modules) · [WDIO Electron API](https://webdriver.io/docs/desktop-testing/electron/api-reference)
- Vor einem Release zusätzlich das paketierte arm64-`.app` starten und Laden von Renderer, Preload und `node-pty` prüfen. Dieser Lauf deckt ASAR, entpackte native Dateien und Signierung ab. WDIO kann dafür über `appBinaryPath` eine App starten. Falls für Release-Builds der Inspector-Fuse deaktiviert wird, bleiben Renderer-Tests möglich. Main-Inspektion und API-Mocks benötigen ein dafür gebautes Testartefakt. [WDIO Common Issues](https://webdriver.io/docs/desktop-testing/electron/common-issues) · [Electron Fuses](https://www.electronjs.org/docs/latest/tutorial/fuses) · [Electron ASAR](https://www.electronjs.org/docs/latest/tutorial/asar-archives)
- Auf einem Linux-CI-Runner braucht Electron eine Anzeige, etwa via Xvfb. WDIO kann Xvfb in headless Linux-Umgebungen starten. Minimap startet unter Windows `claude.exe` direkt oder liest aus einer `claude.cmd` von npm das Ziel und startet das (ADR 0007). Alle Terminals laufen dort in einem PTY-Helfer mit dem mitgelieferten ConPTY (ADR 0008). Unter macOS liest die App einmal über die Login-Shell, wo `claude` liegt und welche Variablen gelten, und startet es danach direkt, ohne Login-Shell; nur wenn `claude` dort ein Alias oder eine Funktion ist, geht jeder Aufruf weiter über die Shell (ADR 0007). Dieser Weg lief nie auf einem Mac. [WDIO Headless und Xvfb](https://webdriver.io/docs/headless-and-xvfb) · [node-pty](https://github.com/microsoft/node-pty)
