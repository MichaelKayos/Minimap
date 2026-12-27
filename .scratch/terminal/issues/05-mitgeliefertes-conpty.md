# 05: Das mitgelieferte ConPTY verwenden

**Früher:** `windows-terminal/02`

**What to build:** Die PTY unter Windows läuft über das ConPTY, das node-pty mitbringt (`conpty.dll` und `OpenConsole.exe` 1.23), nicht über das in Windows eingebaute. Das eingebaute sortiert Ausgabe um, verschluckt Abfragen und zeichnet bei jeder Größenänderung alles neu. Messung: [Recherche](../specs/windows-terminal-research.md), Abschnitt 1. VS Code und herdr machen es genauso.

1. **Einschalten.** `windows-pty-process.ts` übergibt `useConptyDll: true`. Fehlt `prebuilds/win32-<arch>/conpty/conpty.dll` neben `conpty.node`, bleibt es beim eingebauten: node-pty fällt nicht von selbst zurück.
2. **Keine Wartezeit auf DA1.** Das mitgelieferte ConPTY fragt beim Start `ESC[c` und wartet bis zu 3 s. xterm.js antwortet von selbst, aber nur, wenn `terminal.onData` schon an `writeTerminal` hängt und die Antwort die PTY erreicht. Prüfen für: Vollbild, Kachel (`inert`), Fenster im Hintergrund oder minimiert. Reicht das nicht, antwortet der Helfer selbst mit `ESC[?1;2c`, wenn nach 150 ms keine Antwort der Oberfläche da ist. Dann prüfen, dass eine zweite, späte Antwort nicht als Eingabe bei `claude` landet.
3. **Nur ein `kill`.** `terminals.ts` schickt nach 3 s ein zweites `kill`. Mit dem mitgelieferten ConPTY stürzt node-pty dabei ab (node-pty #983). Unter Windows beendet die zweite Stufe den Helfer-Prozess, nicht noch einmal die PTY. Unter macOS bleibt `SIGKILL`.
4. **Paket.** `npm run build:win` enthält `app.asar.unpacked/node_modules/node-pty/prebuilds/win32-x64/conpty/conpty.dll` und `OpenConsole.exe`. `electron-builder.yml` schließt heute nur `third_party` aus, das passt. Ein Test oder ein Schritt im Paketbau prüft es.
5. **Messen.** `scripts/measure-terminal.mjs` und eine Aufzeichnung vor und nach der Änderung.

**Blocked by:** 04

**Status:** resolved

- [x] Unter Windows startet jede PTY mit `useConptyDll: true`. Fehlt die DLL, startet sie mit dem eingebauten ConPTY und die App schreibt einmal eine Zeile ins Protokoll
- [x] `terminal:first-output` liegt beim späteren Anhängen unter 300 ms, auch für eine Kachel und bei minimiertem Fenster. Die 3 s Wartezeit tritt in keinem Fall auf
- [x] Unit-Test: Der zweite Schritt beim Beenden ruft unter Windows nicht noch einmal `kill` der PTY
- [x] Die gepackte App (`build:win`) enthält `conpty.dll` und `OpenConsole.exe` und öffnet damit ein Terminal
- [x] E2E unter Windows grün, darunter der Fall mit der Farbe der Zelle aus Ticket `terminal/03`
- [x] Mit echtem `claude`: Start, Anhängen, Größe ändern, Beenden, App beenden mit offenen Terminals. Kein hängender `OpenConsole.exe` danach (Task-Manager)
- [x] Werte vor und nach der Änderung stehen unter „Comments“
- [x] Unter macOS ändert sich nichts: Die Option steht nur in `windows-pty-process.ts` (nur durch Unit-Tests belegt, nach der Beta nicht neu geprüft)

## Comments

- Bekannte Fehler in node-pty 1.1.0 mit Bezug: #894 (Wartezeit auf DA1), #983 (zweites `kill`), #965 (conhost bleibt nach normalem Ende, vor allem mit dem eingebauten ConPTY), #952 (Wettlauf beim `kill` mit dem eingebauten). Die Betas von 1.2 beheben einen Teil und bringen ConPTY 1.25. Entscheidung E-2 im Plan: erst wechseln, wenn dieses Ticket an einem davon hängt.
- Was bleibt: Im Hintergrund-Dienst von Claude Code läuft laut Fehlerbericht ein zweites, eingebautes ConPTY. Das mitgelieferte räumt nur die äußere Schicht auf.
- Umgesetzt 4. Dezember 2026. `windows-pty-process.ts` startet mit `useConptyDll`, wenn `prebuilds/win32-<arch>/conpty/conpty.dll` da ist (`windows-pty-conpty.ts`, auch in `app.asar.unpacked`). Sonst meldet der Helfer `conpty-missing` und `windows-pty.ts` schreibt einmal je App-Lauf eine Zeile ins Protokoll. DA1: `windows-pty-da1.ts` antwortet nach 150 ms selbst, wenn die Oberfläche es nicht tut, und verwirft dann genau eine späte Antwort der Oberfläche (höchstens 5 s lang). Zweites `kill`: `windows-pty.ts` schickt der PTY nur ein `kill`, die zweite Stufe beendet den Helfer; der Helfer selbst nimmt auch nur ein `kill` an. `terminals.ts` unverändert, Unit-Test hält `SIGKILL` für macOS fest. `build:win` prüft am Ende mit `scripts/check-win-package.mjs`, dass `conpty.dll` und `OpenConsole.exe` im Paket liegen.
- Messung geändert: `terminal:first-output` und `terminal:settled` zählen jetzt ab `ready` der PTY, nicht ab dem Start des Helfers. Die Zeit des Helfers steht in `terminal:conpty-start`. Die Werte aus Ticket 01 enthielten sie noch (550 bis 670 ms).
- **Vorher** (Ticket 01, eingebautes ConPTY, ab Start des Helfers): erste Ausgabe 550 bis 670 ms, davon Helfer 480 bis 600 ms, also rund 50 bis 70 ms nach dem Start der PTY.
- **Nachher**, gepackte App, mitgeliefertes ConPTY, Maschine 1: erste Ausgabe (die DA1-Abfrage des ConPTY, 4 Bytes) 19 bis 32 ms nach dem Start der PTY. Drei Kacheln: 29 bis 30 ms, „das Bild steht“ nach 186 bis 187 ms. Minimiertes Fenster (Session per CLI gestartet, App hängt sie im Hintergrund an): 21 ms, Bild nach 177 ms. Neue Session im Vollbild: 19 und 32 ms. Die 3 s Wartezeit trat nie auf. `terminal:kill` 77 ms, ohne Absturz. Nach „Beenden“ und nach Schließen der App mit offenen Terminals blieb kein `OpenConsole.exe` übrig. Skript (Ticket 01): Aufbau 1,0 s statt 0,8 s, aber 2165 statt 2624 Bytes und weniger `ESC[2J`.
- Offen: (1) Der Fall „DLL fehlt“ ist umgesetzt, aber nicht live geprüft (Paket ohne DLL gestartet). (2) E2E: 50 grün, darunter der Farbfall; rot bleibt nur der alte Fall „speichert eine Diagnoseaufzeichnung …“, der schon vor diesem Ticket scheiterte (siehe `architecture/05`). Darum bleibt der Status.
- Stolpersteine beim Messen, nicht vom Code: (a) Auf Maschine 1 hielt Chromium das Fenster für verdeckt (`document.visibilityState` „hidden“) und zeichnete nichts, auch mit dem Stand vor diesem Ticket. Gemessen wurde mit `--disable-features=CalculateNativeWinOcclusion`. (b) Einmal stürzte `claude attach` mit einem JavaScriptCore-Speicherfehler ab (Code 0xC0000409). Der Rechner hatte da 29 `claude`-Prozesse und nur noch 323 MB freien Commit-Speicher. Nach dem Aufräumen lief alles.
- Abgeschlossen in Feinschliff 23 (4. Dezember 2026), nach den Belegen aus anderen Tickets: Rückfall ohne DLL echt gelaufen in `terminal/13` (`conpty.dll` im Paket umbenannt, beide Terminals mit Bild, `main.log` mit `"conpty":"eingebaut"`; der Helfer prüft jetzt auch `OpenConsole.exe`). E2E auf der Beta dreimal hintereinander grün, erste Stufe 59/59 mit dem Farbfall „zeigt die Farben aus claude attach …“, zweite 2/2 (`quality/04`). Die Messwerte oben stammen noch von node-pty 1.1.0; DA1 beantwortet der Helfer seit `terminal/13` im Vorspann, die Zeiten dazu stehen dort. macOS nicht geprüft.
