# Electron automatisiert testen

Recherche vom 29. November 2026. Die Teststrategie orientiert sich an den Grenzen zwischen Vue, Electron, Claude Code und macOS.

## Werkzeugvergleich

| Werkzeug | Was es prüft | Einsatz für Minimap |
| --- | --- | --- |
| WebdriverIO mit `@wdio/electron-service` | Start, Renderer, Eingaben und Fenster über ChromeDriver. Der Dienst ordnet Electron die Chromium-Version zu und bietet über CDP Zugriff auf Main und Electron-API-Mocks. | Gewählt für die Electron-Suite. Die Projektbasis verwendet WDIO 9 und Electron Service 10, dessen Paket genau diese WDIO-Hauptversion selbst verwendet. [Electron-Leitfaden](https://www.electronjs.org/docs/latest/tutorial/automated-testing) · [WDIO-Konfiguration](https://webdriver.io/docs/desktop-testing/electron/configuration) · [Paketquellcode](https://github.com/webdriverio-community/wdio-electron-service) |
| Playwright | `_electron.launch()` und `firstWindow()` für App und Renderer, `ElectronApplication.evaluate()` für Main. Der Test-Runner bietet Traces mit Aktionsschritten und DOM-Snapshots. Die Electron-API ist als experimentell dokumentiert. | Gute Alternative, wenn das Team bereits Playwright nutzt oder mit Traces arbeitet. Native Dateidialoge lassen sich per `evaluate()` auf der Main-Seite ersetzen. [Electron-API](https://playwright.dev/docs/api/class-electron) · [Trace Viewer](https://playwright.dev/docs/trace-viewer) |
| ChromeDriver direkt | WebDriver-Kommandos gegen Electron mit selbst verwaltetem Treiber, App-Start und Aufräumen. | Für bestehende Selenium-Infrastruktur denkbar. Der WDIO-Dienst übernimmt hier Treiberwahl, Lebenszyklus und Main-Integration. [Electron-Leitfaden](https://www.electronjs.org/docs/latest/tutorial/automated-testing) |
| Vitest und optional ein Renderer-Test in Chrome | Parser und Zustandslogik isoliert. Renderer-Tests in Chrome können viele Ansichten rasch prüfen, wenn die Preload-Schnittstelle durch Testdaten ersetzt wird. | Der vorhandene Vitest-Lauf prüft die Transkriptparser, das Lesen und Beobachten für die Dateivorschau, die Dateiliste und die Rangfolge der Dateisuche, die Darstellung von Markdown, auch mehrerer Texte in einem Auftrag, und die Auswahl der Nachrichten, die die Leseansicht noch darzustellen hat. Weitere Varianten gehören dorthin. Electron-E2E prüft, ob echte Fenster, Preload, IPC und Dateisystem zusammenspielen. [Vitest](https://vitest.dev/guide/) · [WDIO Browser-Modus](https://webdriver.io/docs/wdio-electron-service) · [Electron IPC](https://www.electronjs.org/docs/latest/tutorial/ipc) |
| Appium Mac2 | Steuert native macOS-Oberflächen mit XCTest. Installation und Rechte für den Runner kommen zusätzlich hinzu. | Eine Option, wenn ein nativer Dialog, ein Menü oder ein Systemablauf regelmäßig automatisch bedient werden muss. Für die Ordnerauswahl reicht zunächst, das Dialogergebnis zu setzen und den anschließenden IPC-Ablauf zu prüfen. [Mac2-Treiber](https://github.com/appium/appium-mac2-driver) · [WDIO Electron API](https://webdriver.io/docs/desktop-testing/electron/api-reference) |

Spectron wurde 2022 offiziell eingestellt. [Spectron-Repository](https://github.com/electron-userland/spectron)

## Was die Suite prüft

- Die Startseite zeigt das vorbereitete Beispielprojekt. Ein Klick öffnet sein Fenster. Die Sessions erscheinen in Statusreihenfolge. Dabei schließt sich die Startseite. Eine weitere Ordnerauswahl für denselben Pfad verwendet das bestehende Fenster.
- Ordner öffnen und wechseln: Abbruch und Fehler lassen das Fenster offen. „Ordner wechseln“ schließt das alte Fenster, auch wenn die gewählte Umgebung schon offen ist. Doppelklicks ergeben nur ein Fenster und eine Ordnerauswahl. Nach der letzten Umgebung kommt die Startseite erst über das Dock zurück.
- Subagents stehen mit Name und Subagent-Status in Kachel und Vollbild und ändern sich über den echten Dateiwächter. Ein Name mit HTML bleibt Text. 30 Subagents lassen das Live-Terminal der Kachel dasselbe Element in gleicher Größe.
- Eine beendete Session öffnet den tatsächlichen JSONL-Verlauf. Nachrichten beider Seiten erscheinen dort als Markdown mit Syntaxfarben, ein Link geht über das ersetzte `shell.openExternal` an den Browser, und das Fenster bleibt bei der App. Wer mitten im Verlauf liest, behält seine Stelle, während darüber Nachrichten als Markdown erscheinen; der Test hält dazu die Antworten des Arbeits-Threads an und gibt sie einzeln frei. Das Archiv zeigt die synthetisch archivierte Session.
- Im Explorer erscheint eine neu angelegte Datei über den echten Dateiwächter. Der Dialog „Neue Session“ lässt sich per Alt-Klick öffnen und per Escape schließen.
- Die Dateivorschau zeigt Markdown und Code mit Syntaxfarben aus dem Arbeits-Thread. Markdown und SVG mit Skripten führen nichts aus, laden nichts aus dem Netz, und das Fenster bleibt bei der App. Die Vorschau lädt bei Änderungen neu. `shell.openPath` und `shell.openExternal` sind ersetzt, es startet kein anderes Programm.
- Die Suche nach Dateinamen öffnet sich mit der Lupe und über den Menüeintrag mit Cmd+P, findet auch in `.git` und `node_modules`, und Enter zeigt die Datei in der Vorschau und sichtbar markiert im Baum. Esc schließt nur die Suche; über dem Terminal kommt dabei nichts in der PTY an. Über einem Dialog öffnet sie sich nicht. Echte Tastendrücke erreichen das Menü von macOS nicht, darum prüft die Suite das Kürzel am Menüeintrag.
- Eine aus dem Baum aufs Terminal gezogene Datei kommt als `@pfad` ohne Enter in der PTY an. Auf einer Kachel im Raster, nach einem gescheiterten `attach` und bei Fremdem geschieht nichts. Das Terminal hängt dafür an einem nachgebauten `attach`, das die Eingabe mitschreibt.
- Eine Datei an den linken oder rechten Rand des Hauptbereichs gezogen halbiert schon beim Ziehen die offene Session oder Datei. Loslassen öffnet die Datei in der freien Hälfte, Verlassen der Zone stellt das Vollbild wieder her. ✕ schließt eine Hälfte, ◀ Raster beide, und Tastatureingaben erreichen nur die aktive Hälfte. Ist schon geteilt, gibt es keine Randzonen.
- Im Vollbild öffnet „◫ Daneben“ ein Popup mit dem Raster; Esc oder ein Klick daneben schließt es. Eine Kachel an den Rand gezogen macht das Popup unsichtbar und halbiert die Ansicht, Loslassen öffnet die Session in der freien Hälfte: als Terminal bei Ort *Hintergrund*, sonst als Leseansicht. Die schon offene Session ist ausgegraut und lässt sich nicht ziehen, bei geteilter Ansicht ist der Knopf ausgegraut. Session + Session und Datei + Session gehen, die Eingabe erreicht nur die aktive Hälfte.
- „Umbenennen“: ✎ und das Rechtsklick-Menü sperren bei einer Session im Terminal mit Hinweis. Bei einer beendeten schreibt das echte Agent SDK den Titel. Im Terminal der App kommt aus Kopfzeile und Kachel genau `/rename <Name>` und ein Enter an; dafür zeigt ein nachgebautes `attach` die Eingabe so gerahmt wie claude.

Der Testbuild unter `out-e2e/` lädt die App aus gebautem HTML, Preload und Main. Er ersetzt die `Platform`-Anbindung an Shell und Claude-Code-Kommando, damit der Lauf ohne Installation, Account oder Zugangsdaten auskommt. Electron erhält ein frisches `userData`- und `sessionData`-Verzeichnis. Das echte Agent SDK listet die synthetischen Sessions unter `CLAUDE_CONFIG_DIR`. Transkripte, Archiv, Dateibaum und Benutzereinstellungen liegen im selben temporären Testverzeichnis. `npm run build` und die Paketierung verwenden den regulären Einstiegspunkt. [Electron App-Pfade](https://www.electronjs.org/docs/latest/api/app#appsetpathname-path) · [Agent-SDK-Sessions](https://platform.claude.com/docs/en/agent-sdk/sessions)

## Ausführen und Screenshots aktualisieren

Mit Node.js 24 und einer Desktop-Sitzung im Projektordner ausführen. `npm ci` installiert Electron. Beim ersten E2E-Lauf lädt WDIO einen zu Electron passenden ChromeDriver.

```sh
npm ci
npm test
npm run test:e2e
npm run screenshots
```

`test:e2e` führt die Suite aus und schreibt Protokolle sowie Fehlerbilder unter `artifacts/e2e/`. `screenshots` führt dieselbe Suite aus und schreibt nach einem erfolgreichen Lauf vier PNGs nach `docs/screenshots/`. Die Aufnahmen verwenden einen Renderer-Ausschnitt von 1200 × 800 Pixeln bei Geräteskalierung 1. Die Startseite zeigt im Bild einen fiktiven Projektpfad. Die relativen Bildlinks in der README bleiben bei einer Aktualisierung gleich. [WDIO saveScreenshot](https://webdriver.io/docs/api/browser/saveScreenshot/) · [Chromium-Emulation](https://chromedevtools.github.io/devtools-protocol/tot/Emulation/#method-setDeviceMetricsOverride) · [GitHub README](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-readmes)

Sobald der Workflow auf `main` liegt, kannst du ihn auf GitHub unter **Actions → Electron E2E → Run workflow** manuell starten und den Branch auswählen. Mit der GitHub CLI geht das über `gh workflow run electron-e2e.yml --ref BRANCH`. [GitHub-Workflow manuell starten](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)

Der Workflow führt Typprüfung, Unit-Tests und Electron-E2E auf `macos-15` (Apple Silicon) und `windows-2025` (x64) aus. Unter Windows prüft er auch den Aufruf einer lokalen EXE sowie ConPTY mit einem Testprozess und baut die x64-App. Die neu erzeugten PNGs stehen als `readme-screenshots-macos` und `readme-screenshots-windows` bereit. Für eine README-Aktualisierung die macOS-PNGs nach `docs/screenshots/` übernehmen und einchecken. Protokolle und Fehlerbilder stehen in `electron-e2e-diagnostics-macos` und `electron-e2e-diagnostics-windows`. [GitHub-Runner](https://docs.github.com/en/actions/reference/runners/github-hosted-runners) · [Workflow-Artefakte herunterladen](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/download-workflow-artifacts)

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
- Auf einem Linux-CI-Runner braucht Electron eine Anzeige, etwa via Xvfb. WDIO kann Xvfb in headless Linux-Umgebungen starten. Minimap verwendet unter Windows die native `claude.exe` und ConPTY. Unter macOS verwendet die App weiterhin die Login-Shell. [WDIO Headless und Xvfb](https://webdriver.io/docs/headless-and-xvfb) · [node-pty](https://github.com/microsoft/node-pty)
