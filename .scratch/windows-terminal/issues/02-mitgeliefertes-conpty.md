# 02: Das mitgelieferte ConPTY verwenden

**What to build:** Die PTY unter Windows läuft über das ConPTY, das node-pty mitbringt (`conpty.dll` und `OpenConsole.exe` 1.23), nicht über das in Windows eingebaute. Das eingebaute sortiert Ausgabe um, verschluckt Abfragen und zeichnet bei jeder Größenänderung alles neu. Messung: [Recherche](../research.md), Abschnitt 1. VS Code und herdr machen es genauso.

1. **Einschalten.** `windows-pty-process.ts` übergibt `useConptyDll: true`. Fehlt `prebuilds/win32-<arch>/conpty/conpty.dll` neben `conpty.node`, bleibt es beim eingebauten: node-pty fällt nicht von selbst zurück.
2. **Keine Wartezeit auf DA1.** Das mitgelieferte ConPTY fragt beim Start `ESC[c` und wartet bis zu 3 s. xterm.js antwortet von selbst, aber nur, wenn `terminal.onData` schon an `writeTerminal` hängt und die Antwort die PTY erreicht. Prüfen für: Vollbild, Kachel (`inert`), Fenster im Hintergrund oder minimiert. Reicht das nicht, antwortet der Helfer selbst mit `ESC[?1;2c`, wenn nach 150 ms keine Antwort der Oberfläche da ist. Dann prüfen, dass eine zweite, späte Antwort nicht als Eingabe bei `claude` landet.
3. **Nur ein `kill`.** `terminals.ts` schickt nach 3 s ein zweites `kill`. Mit dem mitgelieferten ConPTY stürzt node-pty dabei ab (node-pty #983). Unter Windows beendet die zweite Stufe den Helfer-Prozess, nicht noch einmal die PTY. Unter macOS bleibt `SIGKILL`.
4. **Paket.** `npm run build:win` enthält `app.asar.unpacked/node_modules/node-pty/prebuilds/win32-x64/conpty/conpty.dll` und `OpenConsole.exe`. `electron-builder.yml` schließt heute nur `third_party` aus, das passt. Ein Test oder ein Schritt im Paketbau prüft es.
5. **Messen.** `scripts/measure-terminal.mjs` und eine Aufzeichnung vor und nach der Änderung.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Unter Windows startet jede PTY mit `useConptyDll: true`. Fehlt die DLL, startet sie mit dem eingebauten ConPTY und die App schreibt einmal eine Zeile ins Protokoll
- [ ] `terminal:first-output` liegt beim späteren Anhängen unter 300 ms, auch für eine Kachel und bei minimiertem Fenster. Die 3 s Wartezeit tritt in keinem Fall auf
- [ ] Unit-Test: Der zweite Schritt beim Beenden ruft unter Windows nicht noch einmal `kill` der PTY
- [ ] Die gepackte App (`build:win`) enthält `conpty.dll` und `OpenConsole.exe` und öffnet damit ein Terminal
- [ ] E2E unter Windows grün, darunter der Fall mit der Farbe der Zelle aus Ticket `architektur/01`
- [ ] Mit echtem `claude`: Start, Anhängen, Größe ändern, Beenden, App beenden mit offenen Terminals. Kein hängender `OpenConsole.exe` danach (Task-Manager)
- [ ] Werte vor und nach der Änderung stehen unter „Comments“
- [ ] Unter macOS ändert sich nichts: Die Option steht nur in `windows-pty-process.ts`

## Comments

- Bekannte Fehler in node-pty 1.1.0 mit Bezug: #894 (Wartezeit auf DA1), #983 (zweites `kill`), #965 (conhost bleibt nach normalem Ende, vor allem mit dem eingebauten ConPTY), #952 (Wettlauf beim `kill` mit dem eingebauten). Die Betas von 1.2 beheben einen Teil und bringen ConPTY 1.25. Entscheidung E-2 im Plan: erst wechseln, wenn dieses Ticket an einem davon hängt.
- Was bleibt: Im Hintergrund-Dienst von Claude Code läuft laut Fehlerbericht ein zweites, eingebautes ConPTY. Das mitgelieferte räumt nur die äußere Schicht auf.
