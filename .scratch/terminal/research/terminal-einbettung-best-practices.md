# Recherche: Wie Electron-Apps Terminals einbetten, und was Minimap übernehmen sollte

Stand: 2026-12-09. Geprüft habe ich den Quelltext von VS Code (`microsoft/vscode` @ `4f21d77`), Hyper (`vercel/hyper` @ `890a332`), Tabby (`Eugeny/tabby` @ `4f0654d`) und Wave Terminal (`wavetermdev/waveterm` @ `5f7f018`). Alle Links zeigen auf genau diese Commits. In Minimap sind installiert: node-pty **1.2.0-beta.19**, `@xterm/xterm` **6.0.0**, `addon-webgl` 0.19.0, `addon-fit` 0.11.0, `addon-web-links` 0.12.0 und Electron **45.5.0** (`package.json`). node-pty habe ich direkt in `node_modules/node-pty` gelesen.
Vorgehen: Die Dateien habe ich gezielt nach Stichworten durchsucht und die Stellen ganz gelesen, die eine Aussage tragen. Ganze Dateien habe ich nicht Zeile für Zeile gelesen. Von Hyper, Tabby und Wave kenne ich nur die Seite des Prozesses (Start, Umgebung, Beenden, Bremse) und bei Wave dazu `termwrap.ts`. Ihre Oberfläche, Tastenkürzel und Teilungen habe ich **nicht** geprüft. Zed, Warp und Windows Terminal habe ich nicht gelesen. Wo ich sie brauche, zitiere ich die Windows-Doku, auf der Windows Terminal aufbaut.

Legende: **[LOKAL]** steht im Minimap-Repo oder in `node_modules`. **[ABGELEITET]** ist meine Folgerung und ungeprüft. **[NICHT GEPRÜFT]** heißt: Die Quelle habe ich nicht geöffnet oder nicht erreicht. Alles andere steht in der verlinkten Quelle. Die Gravis-Taste schreibe ich als `` ` ``.

## Kurzfassung

1. **Kürzel auf macOS ändern (Entscheidung 17).** `` ⌘⇧` `` belegt macOS selbst (voriges Fenster der App, [Apple][apple-keys]). VS Code nimmt auf dem Mac `` ⌃⇧` ``, nicht ⌘ ([terminalActions.ts][vs-actions]).
2. **Entscheidung 15 trägt so nicht.** Mit dem mitgelieferten ConPTY schließt node-pty nur die Pseudokonsole; die Konsolenprozesse beendet es nur ohne DLL ([LOKAL] `windowsPtyAgent.js:199-218`), Job-Objekte kennt es nicht. Unter Unix liegen Jobs einer Shell mit Jobsteuerung in eigenen Prozessgruppen ([POSIX `_exit`][posix-exit], Begründung); „Prozessgruppe“ trifft sie nicht.
3. **Die Shell-Umgebung auf allen Systemen bereinigen.** Unter Unix bereinigt Minimap heute nichts (Ticket 06 war nur Windows), unter keinem System `ELECTRON_*`. VS Code entfernt `ELECTRON_*` und `VSCODE_*` immer ([processes.ts][vs-processes]).
4. **Die Bremse mit Shell-Last messen (Ticket 21).** „Keine Bremse“ stützt sich nur auf `claude attach`. VS Code, Tabby und die xterm.js-Anleitung bremsen mit Bestätigung ([VS][vs-common], [Tabby][tabby-pty], [xterm.js][xterm-flow]).
5. **Titel unter Windows prüfen (Entscheidung 11).** VS Code kürzt Sequenz-Titel, die wie ein `.exe`-Pfad aussehen, und zeigt als Standard ohnehin `${process}` ([terminalInstance.ts][vs-instance], [terminalConfiguration.ts][vs-config]). Ohne Filter stünde womöglich der Pfad von `pwsh.exe` auf der Kachel **[ABGELEITET]**.
6. **Enden genauer unterscheiden (Entscheidungen 8, 10).** Von Minimap beendet, Verbindung verloren und „Start gescheitert“ sind keine „Code n“; VS Code und Hyper behandeln den gescheiterten Start eigens ([VS][vs-instance], [Hyper][hyper-session]).
7. **Die Shell als absoluten Pfad bestimmen (Entscheidung 5)**, mit den Rückfällen von VS Code ([powershell.ts][vs-powershell], [shell.ts][vs-shell]).
8. **Behalten:** Windows-Helfer als `utilityProcess` mit mitgeliefertem ConPTY, 5 ms Bündeln, WebGL mit Rückfall unter macOS/Linux und DOM unter Windows. Nicht übernehmen: Shell-Integration durch Einschleusen in die Startdateien des Nutzers; Persistenz (Entscheidung 3).

---

## 1. Prozessmodell

**Was andere tun**
- **VS Code:** Alle PTYs laufen in einem eigenen „pty host“. In Electron ist das ein `UtilityProcess` mit MessagePort ([electronPtyHostStarter.ts][vs-starter]). Ein Herzschlag kommt alle 5 s. Bleibt er 6 s aus, gibt es eine Warnung, nach weiteren 5 s gilt der pty host als nicht ansprechbar. Der zweite Zeitgeber soll keinen falschen Alarm nach dem Ruhezustand geben ([terminal.ts, `HeartbeatConstants`][vs-common]). Der Herzschlag **meldet nur**. Neu gestartet wird nur, wenn der Prozess endet, mit Obergrenze (`MaxRestarts = 5`, [ptyHostService.ts][vs-hostservice]). Jedes Fenster bekommt einen eigenen MessagePort zum pty host (`utilityProcess.connect()` je Fenster, [electronPtyHostStarter.ts][vs-starter]); die Daten gehen also nicht über den Hauptprozess. Gebündelt wird mit 5 ms (`TerminalDataBufferer`, [terminalDataBuffering.ts][vs-buffering]).
- **Hyper:** node-pty im Hauptprozess, gebündelt mit 16 ms bzw. 200 KB ([app/session.ts][hyper-session]).
- **Tabby:** node-pty im Hauptprozess über `ipcMain` ([app/lib/pty.ts][tabby-pty]).
- **Wave:** keine node-pty. Ein eigenes Go-Backend startet die PTY mit `creack/pty` ([shellexec.go][wave-shellexec], [go.mod][wave-gomod]).
- **node-pty** selbst ist laut README nicht threadsicher, also kein Weg über Worker-Threads ([LOKAL] `README.md:121-123`).

**Was Minimap heute tut**
- Windows: ein `utilityProcess` „Minimap ConPTY“ für alle Terminals (`src/main/adapters/node-pty/win32/pty.ts:133`, ADR 0008). Er startet neu, außer er stürzte schon in der ersten Sekunde ab (`pty.ts:39`, `:150`). Nach drei gescheiterten Starts in Folge startet er ebenfalls neu (`:47`, `:113-117`). Hängt ein Start 30 s, wird er beendet (`:41`, `:172-176`). Einen Herzschlag gibt es nicht (`:145`).
- macOS/Linux: node-pty im Hauptprozess (`src/main/app/pty-spawner.ts:8-10`, `adapters/node-pty/unix.ts`). Gebündelt wird überall mit 5 ms (`shared/terminal/terminal-output.ts:68`). Die Daten laufen Helfer → Hauptprozess → Fenster (`win32/pty.ts:141`, `terminals.ts:190-192`).

**Empfehlung.** Den Aufbau behalten. Zwei Lücken bleiben, beide klein. (a) Einen Helfer, der **nach** dem Start hängt, erkennt Minimap nicht. Ein Herzschlag nach dem Muster von VS Code wäre der Weg, ist aber erst nötig, wenn so ein Hänger je beobachtet wird. (b) Neu gestartet wird ohne Obergrenze; VS Code hat eine. Der Umweg über den Hauptprozess ist gemessen unkritisch (Ticket 15); ein MessagePort direkt vom Helfer ins Fenster wie bei VS Code wäre erst bei einer Bremse (Kapitel 4) zu erwägen. Ob das mit `contextIsolation` und dem Preload von Minimap sauber geht, habe ich nicht geprüft **[NICHT GEPRÜFT]**. Unter Unix gilt: Erst wenn die Messung aus Kapitel 4 den Hauptprozess belastet zeigt, auch dort einen Helfer erwägen.

## 2. Shell und Umgebung

**Was andere tun**
- **VS Code, Windows:** Die Standard-Shell ist die erste gefundene PowerShell. Gesucht wird `pwsh` in Program Files, MSIX, als .NET-Tool und über Scoop, dann die Preview, zuletzt Windows PowerShell unter `%windir%\System32\WindowsPowerShell\v1.0\powershell.exe` ([powershell.ts][vs-powershell], [shell.ts][vs-shell], [terminalProfiles.ts][vs-profiles]).
- **VS Code, Unix:** `$SHELL`, sonst `userInfo().shell`, sonst `sh`; `/bin/false` wird zu `/bin/bash` ([shell.ts][vs-shell]). Die Profile für macOS starten bash, zsh und fish mit `-l` ([terminalPlatformConfiguration.ts][vs-platformconfig]). `$SHELL` kann veraltet sein, etwa nach `chsh` bei Start aus dem Dock ([terminalProfiles.ts][vs-profiles]).
- **VS Code, Umgebung:** `sanitizeProcessEnvironment` entfernt `ELECTRON_*`, `VSCODE_*` (mit wenigen Ausnahmen), `SNAP*` und `GDK_PIXBUF_*` ([processes.ts][vs-processes]). Danach setzt VS Code `TERM_PROGRAM=vscode` und `COLORTERM=truecolor` und je nach `detectLocale` (Standard `auto`) ein UTF-8-`LANG` ([terminalEnvironment.ts][vs-wb-env], [terminalConfiguration.ts][vs-config]).
- **Hyper:** `--login` als Standard. Gesetzt werden `LANG` aus der System-Locale mit `.UTF-8`, `TERM=xterm-256color`, `COLORTERM=truecolor` und `TERM_PROGRAM` ([session.ts][hyper-session]).
- **Tabby:** `TERM`, `COLORTERM` und `TERM_PROGRAM=Tabby`. Unter macOS kommt `LANG` aus `LC_CTYPE` bzw. `en_US.UTF-8`, falls `LC_ALL` fehlt ([tabby-local/src/session.ts][tabby-session]).
- **Wave:** `-l` für die Login-Shell; `LANG` nur, wenn es fehlt ([shellexec.go][wave-shellexec]).

**Was Minimap heute tut**
- Entscheidung 5: Windows `pwsh`, wenn auf dem PATH, sonst `powershell`; Unix die Login-Shell aus `$SHELL`. Für `claude` nimmt macOS heute fest `zsh` (`adapters/platform/darwin.ts:15`). Linux geht von `$SHELL` zu `userInfo().shell` und nimmt nur zsh oder bash, sonst bash (`linux.ts:13-27`).
- Umgebung: Unter Windows entfernt `claudeEnvironment` `NO_COLOR`, `FORCE_COLOR`, `TERM*`, `TERM_PROGRAM*`, `WT_*`, `VSCODE_*`, `CLAUDECODE` u. a. und setzt `TERM`, `COLORTERM` und `FORCE_HYPERLINK` (`win32-launch.ts:139-159`). Unter Unix setzt `terminalEnvironment` nur `COLORTERM` und ein `LC_CTYPE`, wenn die Locale fehlt (`platform/unix.ts:66-74`), auf `process.env` bzw. die aus der Login-Shell gelesene Umgebung (`:134-149`); bereinigt wird **nichts**. Das war Absicht: Ticket 06 galt nur Windows („Unter macOS ändert sich nichts“). Entscheidung 13 („bereinigt wie für `claude`“) hieße unter Unix also: gar nicht. `ELECTRON_*` entfernt keines der beiden. Im Dev-Lauf steht zum Beispiel `ELECTRON_RENDERER_URL` in `process.env` (`main/windows/windows.ts:213`).

**Empfehlung.**
- Eine Funktion `shellEnvironment()` für alle Systeme. Sie entfernt `ELECTRON_*` und `VSCODE_*` wie VS Code, dazu die Kennungen fremder Terminals und `CLAUDECODE`/`CLAUDE_CODE_ENTRYPOINT`, wie Windows es heute tut. Sie setzt `TERM`/`COLORTERM`. Die Locale bekommt einen Rückfall wie in `terminalEnvironment`. Ein `ELECTRON_RUN_AS_NODE`, das durchsickert, brächte jede Electron-App zum Scheitern, die aus der Shell startet, etwa `code .` **[ABGELEITET]**. `TERM_PROGRAM=Minimap` setzen alle drei Electron-Apps. Für `claude` hat Minimap es bewusst weggelassen (claude-code #98832). Für die Shell schlage ich es nicht vor.
- Die Shell als **absoluten Pfad** bestimmen. Windows: `pwsh.exe` im PATH, dann `%ProgramFiles%\PowerShell\7\pwsh.exe`, dann `%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe`. Ein bloßes `powershell` würde in Ordnern und im PATH gesucht. Unix: `$SHELL` → `userInfo().shell` → `/bin/zsh` (macOS) bzw. `/bin/bash`; `/bin/false` und `nologin` abfangen. Das passt zu Entscheidung 5 und ändert sie nicht.

## 3. Lebensdauer und Aufräumen von Prozessbäumen

**Was andere tun**
- **node-pty, Windows:** `kill()` schließt die Pseudokonsole. **Ohne** `useConptyDll` holt es vorher die Liste der Prozesse an der Konsole und beendet jeden einzeln. **Mit** der DLL schließt es nur die Eingabe und die Pseudokonsole ([LOKAL] `lib/windowsPtyAgent.js:193-222`). Job-Objekte kommen in `src/` und `lib/` nicht vor ([LOKAL]).
- **Windows:** `ClosePseudoConsole` schickt jedem verbundenen Programm `CTRL_CLOSE_EVENT` ([MS][ms-closepc]). Danach hat das Programm 5000 ms (`SPI_GETHUNGAPPTIMEOUT`), dann beendet das System es ([MS][ms-handler]). Prozesse, die nicht an der Konsole hängen (eigene Konsole, `DETACHED_PROCESS`), erreicht das nicht **[ABGELEITET]**. Das schafft nur ein Job-Objekt mit `JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE` ([MS][ms-job]).
- **node-pty, Unix:** Die Shell startet als Sitzungsleiter (`POSIX_SPAWN_SETSID`, [LOKAL] `src/unix/pty.cc:788`, ein Startweg; den Weg unter Linux habe ich nicht einzeln geprüft). `kill(sig)` trifft nur `this.pid`, Standard ist SIGHUP ([LOKAL] `lib/unixTerminal.js:228-231`).
- **POSIX/bash:** Endet der steuernde Prozess, bekommt die Vordergrund-Prozessgruppe SIGHUP ([POSIX `_exit`][posix-exit]). Laut der Begründung derselben Seite ist der steuernde Prozess wegen der Jobsteuerung meist eine Shell, die allein in ihrer Prozessgruppe steht. Eine interaktive bash schickt SIGHUP vor dem Ende an alle Jobs weiter, außer an die mit `disown` ([bash Signals][bash-signals]).
- **VS Code:** ruft nur `IPty.kill()`. Beim Beenden gibt es 250 ms zum Leeren der Ausgabe und höchstens 5 s bis zum harten Ende. Unter Windows wird nie sofort beendet. Ohne DLL liegen zwischen kill und spawn 250 ms ([terminalProcess.ts][vs-process]). Ein eigenes Aufräumen von Prozessbäumen habe ich nicht gefunden.
- **Tabby:** Windows `kill()`. Unix SIGTERM, nach 500 ms SIGKILL, falls die PID noch lebt ([session.ts][tabby-session]). **Wave:** `KillGraceful` mit 400 ms ([shellexec.go][wave-shellexec]). **Hyper:** nur `pty.kill()` ([session.ts][hyper-session]).
- **Electron:** `utilityProcess.kill()` beendet mit SIGTERM und räumt den Prozess ab. Was mit Hilfsprozessen beim Beenden der App geschieht, sagt die Seite nicht ([Electron][el-utility]) **[NICHT GEPRÜFT]**.

**Was Minimap heute tut**
- Unix: hangup/terminate/force = SIGHUP/SIGTERM/SIGKILL an die PID der Shell (`adapters/node-pty/unix.ts:20-24`, `:66`). Beim Beenden der App bekommt jedes Terminal SIGHUP, gewartet wird nicht (`unix.ts:76-88`, `waitsForExitsOnQuit: false`).
- Windows: Die erste Stufe schließt die Pseudokonsole genau einmal (#983); `force` beendet die eine PID (`win32/host.ts:145-166`). Das mitgelieferte ConPTY ist an (`host.ts:121`), es gibt also **kein** Beenden der Konsolenprozesse durch node-pty. Beim Beenden der App wartet Minimap auf die Terminals (`win32/pty.ts:244`).
- Bitten, nach 3 s hart beenden (`shared/terminal/terminal-lifecycle.ts:21`). Ticket 25 ist offen; Entscheidung 15 verlangt „Windows: Job-Objekt, Unix: Prozessgruppe“.

**Empfehlung.**
- **Unix:** „Prozessgruppe“ in Entscheidung 15 durch „Sitzung“ ersetzen. Erste Stufe SIGHUP an die Shell: bash leitet es an ihre Jobs weiter, und mit dem Ende der Shell bekommt der Vordergrund es vom Kern. Nach der Frist bekommen alle Prozesse mit `sid == pid der Shell` SIGKILL. Gefunden werden sie über `ps -o pid=,sess=` bzw. `/proc` **[ABGELEITET]**. `kill(-pid)` allein reicht nicht, siehe oben. Beim Beenden der App unter Unix auf die Shells warten (bis 3 s), sonst stirbt der Zeitgeber für das harte Beenden mit der App (Ticket 25).
- **Windows:** Ein Job-Objekt braucht nativen Code. Möglich wären ein eigenes kleines Addon im Helfer oder ein Patch an node-pty. Weil der Helfer alle Terminals hält, geht ein Job je Shell. Bis dahin deckt `CTRL_CLOSE_EVENT` den Normalfall ab (`npm run dev` hängt an der Konsole). Die Zusage in Ticket 30 („kein Prozess lebt mehr“) sollte erst mit dem Job-Objekt gelten. Mit Ticket 25 messen.

## 4. xterm.js einbinden

**Was andere tun**
- **Zeichner:** VS Code lädt WebGL und fällt bei Fehler oder Kontextverlust auf das DOM zurück. Nach einem Fehler merkt es sich das DOM für weitere Terminals (`_suggestedRendererType`) und rechnet die Größe danach neu ([xtermTerminal.ts][vs-xterm]). Einstellung `gpuAcceleration: auto` ([terminalConfiguration.ts][vs-config]). Wave fällt bei Kontextverlust auf das DOM ([termwrap.ts][wave-termwrap]).
- **Zusätze in VS Code:** search, unicode11, ligatures, webgl, serialize, image und clipboard, nachgeladen ([xtermTerminal.ts][vs-xterm]). `unicodeVersion` Standard `11`, `scrollback` Standard 1000 ([terminalConfiguration.ts][vs-config]). xterm.js selbst: `scrollback` 1000, `screenReaderMode` für NVDA/VoiceOver ([LOKAL] `@xterm/xterm/typings/xterm.d.ts:239-251`). VS Code setzt `screenReaderMode` aus dem Barrierefreiheits-Dienst ([terminalInstance.ts][vs-instance]).
- **Bremse:** VS Code pausiert die PTY über 100 000 unbestätigten Zeichen und setzt unter 5 000 fort. Die Oberfläche bestätigt je 5 000 ([terminal.ts `FlowControlConstants`][vs-common], [terminalProcess.ts][vs-process]). Tabby pausiert über 500 KB unbestätigt ([pty.ts][tabby-pty]). Die xterm.js-Anleitung empfiehlt für IPC eine Bremse mit Bestätigung und HIGH ≤ 500 KB. Der Schreibpuffer verwirft über ~50 MB ([xterm.js][xterm-flow]). `handleFlowControl` von node-pty reagiert nur auf XON/XOFF, die der Client schreibt ([LOKAL] `lib/terminal.js:76-85`). `pause()` pausiert den Socket, auch unter Windows ([LOKAL] `lib/terminal.js:123-128`). Ob ConPTY dann den Erzeuger anhält, ist **[NICHT GEPRÜFT]**.

**Was Minimap heute tut**
- WebGL unter macOS und Linux, mit Rückfall bei Kontextverlust; Windows nur DOM (`renderer/src/terminal/terminal-look.ts:88-94`, `TerminalPane.vue:297-312`, ADR 0003). Geladen werden fit und web-links, **nicht** unicode11, search oder serialize (`TerminalPane.vue:88-99`, `:516-517`). `scrollback` und `screenReaderMode` stehen auf dem Standard. Größenänderungen sind gedrosselt (`TerminalPane.vue:251-290`, `terminal-sizing.ts`). Die Bremse ist nicht gebaut (ADR 0008, Ticket 21).

**Empfehlung.**
- Die Bremse an Ticket 21 hängen und eine Shell mit `yes` und mit `cat` einer großen Datei messen. Wächst die Schlange, die Bestätigung nach VS Code bauen (Zahlen oben), auf beiden Systemen.
- Mit Shells gibt es mehr Kacheln. Chromium erlaubt 16 WebGL-Kontexte (ADR 0003), unter macOS und Linux trifft der Spaltensprung aus ADR 0003 also früher zu. Die E2E mit 20 Kacheln einmal mit Shells unter macOS laufen lassen.
- `screenReaderMode` an `app.isAccessibilitySupportEnabled()` von Electron koppeln **[ABGELEITET]**: wenig Aufwand, passt zu „Zustand auch als Wort“.
- unicode11 ist eine Abwägung. Breitenfehler bei Emoji kommen in Shells häufiger vor als in Claude Code. Das Laden ändert aber das Breitenmodell auch für Sessions, darum erst messen.

## 5. Titel, Ordner, Ende

**Was andere tun**
- **Titel:** xterm.js meldet OSC 0/2 über `onTitleChange` ([LOKAL] `xterm.d.ts:998-1003`). VS Code zeigt als Standard `${process}`; die Sequenz ist nur `${sequence}` ([terminalConfiguration.ts][vs-config]). Unter Windows macht es aus einem Titel, der wie ein absoluter `.exe`-Pfad aussieht, den Dateinamen ([terminalInstance.ts][vs-instance], `case TitleEventSource.Sequence`).
- **Ordner und Shell-Integration:** VS Code wertet OSC 633 (eigene Folgen), 133 (FinalTerm), 1337 und 7 aus ([shellIntegrationAddon.ts][vs-si]). Eingeschleust werden die Skripte über die Argumente: `--init-file` für bash, `ZDOTDIR` für zsh, `-noexit -command` für pwsh ([node/terminalEnvironment.ts][vs-node-env]). Wave liest OSC 7 und eine eigene Folge 16162 ([termwrap.ts][wave-termwrap]).
- **Ende:** VS Code schließt das Terminal bei jedem Ende. Bei Code ≠ 0 kommt eine Meldung „terminated with exit code: n“, außer `showExitAlert` ist aus oder die letzte Eingabe war Strg+D. Wer das Terminal selbst beendet hat, bekommt keine Meldung. Für „scheitert beim Start“ gibt es einen eigenen Text ([terminalInstance.ts][vs-instance]). Hyper zeigt bei Code > 0 innerhalb von 1 s einen Hinweis und fällt auf die Standard-Shell zurück ([session.ts][hyper-session]). `exit` ohne Zahl gibt in bash den Code des letzten Befehls zurück (aus dem Handbuch bekannt, die Seite [Bourne Shell Builtins][bash-exit] war in dieser Sitzung nicht erreichbar **[NICHT GEPRÜFT]**).

**Was Minimap heute tut.** Entscheidungen 10, 11 und 19, Ticket 34. Der Port kennt `exited` mit `code`, `signal?`, `beforeOutput` und `killed`, dazu `open-failed`, `start-timeout` und `host-lost` (`shared/terminal.ts:32-40`).

**Empfehlung.**
- Ticket 34: Unter Windows einen Titel ausfiltern, der nur der Pfad der Shell ist, oder ihn wie VS Code auf den Namen kürzen. **Zu prüfen**, ob pwsh und powershell beim Start überhaupt einen Titel schicken.
- Ticket 30: „beendet (Code n)“ nur für `exited` ohne `killed`. Für `host-lost` „Verbindung verloren“ mit „Neu öffnen“. Für `beforeOutput` bzw. `open-failed` „Start gescheitert“ mit dem Pfad der Shell. Ein Ende durch ein Signal als Signal zeigen und nicht als Code 129 oder 137. Dass bash nach einem gescheiterten Befehl mit `exit` ≠ 0 endet, als bekannt hinnehmen; die Kachel lässt sich ja schließen.
- Keine Shell-Integration einschleusen: Sie ändert die Startdateien der Shell und passt nicht zur Zurückhaltung. OSC 7 und 133 still mitlesen, wenn die Shell sie ohnehin schickt, wäre später billig (Entscheidung 8 „Kein Ort“ bliebe).

## 6. Persistenz und Wiederverbinden

**Was andere tun.** VS Code verbindet sich nach einem Neuladen des Fensters wieder mit dem laufenden Prozess. Nach einem Neustart der App stellt es den Inhalt wieder her und startet den Prozess neu ([advanced][vs-doc-adv]). Der pty host wartet 60 s auf das Wiederverbinden, im kurzen Fall 6 s ([terminal.ts `LocalReconnectConstants`][vs-common]). Wiederhergestellt werden 100 Zeilen (`persistentSessionScrollback`), mit dem serialize-Zusatz im pty host ([ptyService.ts][vs-ptyservice], [terminalPlatformConfiguration.ts][vs-platformconfig]). Wave speichert den Bildschirm mit `SerializeAddon` als Cache-Datei ([termwrap.ts][wave-termwrap]).

**Was Minimap heute tut.** Entscheidung 3: Die Shell endet mit dem Fenster, auch beim Neuladen. Die Rückfrage nennt die Shells (Entscheidung 9, Ticket 31).

**Empfehlung.** Dabei bleiben. Für „Offen für später“ festhalten: Unter Windows überlebt der Helfer schon heute ein Neuladen des Fensters, und unter Unix der Hauptprozess. Ein Wiederverbinden über das Neuladen bräuchte nur einen Ringpuffer mit der letzten Ausgabe je Shell und eine Frist wie die 60 s von VS Code **[ABGELEITET]**. Das wäre eine Änderung an Entscheidung 3.

## 7. Platz in der Oberfläche, Kürzel, Rückfragen

**Was andere tun (nur VS Code geprüft).**
- `terminal.integrated.defaultLocation` ist Standard `view` (Panel), wahlweise `editor`. Dazu kommt „Create New Terminal in Editor Area to the Side“ ([terminalConfiguration.ts][vs-config], [terminalActions.ts][vs-actions], [basics][vs-doc-basics]).
- Kürzel: Neues Terminal `` Strg+Umschalt+` `` bzw. `` ⌃⇧` `` auf dem Mac; Ein-/Ausblenden `` Strg+` `` bzw. `` ⌃` `` ([terminalActions.ts][vs-actions], [terminal.contribution.ts][vs-contrib]). Die Tasten sind virtuelle Tasten; `` ` `` ist unter Windows `VK_OEM_3`, und Layouts verschieben solche Tasten ([keybindings][vs-doc-keys]). Auf welcher Taste das deutsche Layout `VK_OEM_3` hat, ist **[NICHT GEPRÜFT]**. macOS selbst belegt `` ⌘` `` und `` ⇧⌘` `` für den Fensterwechsel ([Apple][apple-keys]).
- `confirmOnExit` Standard `never`; `confirmOnKill` Standard `editor` und nur bei Kindprozessen ([terminalConfiguration.ts][vs-config]). Kindprozesse erkennt VS Code mit `ps` bzw. der Prozessliste, 5 s gedrosselt ([childProcessMonitor.ts][vs-childmon]). Tabby kann Kindprozesse auflisten ([tabby-electron/src/pty.ts][tabby-electron-pty]); wofür es sie nutzt, habe ich nicht geprüft.
- Teilungen: nebeneinander in einer Gruppe; Strg+Umschalt+5 bzw. ⌘\. Der Ordner einer Teilung folgt `splitCwd` ([basics][vs-doc-basics], [terminalConfiguration.ts][vs-config]). Reiter als Liste neben dem Terminal (`tabs.enabled`, Standard an). Beim Schließen des Fensters gelten `persistentSessionReviveProcess` (Standard `onExit`) und `confirmOnExit` (Standard `never`). Wie VS Code die Größe beim Ziehen entprellt, habe ich nicht gelesen **[NICHT GEPRÜFT]**.

**Was Minimap heute tut.** Kachel bzw. neues Feld neben dem aktiven (Entscheidungen 2, 21, 22). Kürzel `` Strg+Umschalt+` `` / `` ⌘+Umschalt+` `` (Entscheidung 17, Ticket 33); die anderen Kürzel stehen in `src/shared/menu-keys.ts:35-60`. Ein Klick auf Schließen fragt **immer**, solange die Shell offen ist (Ticket 30), weil Kindprozesse nicht erkannt werden (Entscheidung 8).

**Empfehlung.**
- Entscheidung 17 für macOS auf `` ⌃⇧` `` ändern, wie VS Code; `` ⌘⇧` `` gehört dem System. Unter Windows prüfen, ob die Electron-Beschleunigertaste `` ` `` auf deutschem Layout ankommt (Ticket 33 verlangt das schon). Sonst im Renderer auf `event.code === 'Backquote'` hören, also auf die Lage der Taste und nicht auf das Zeichen **[ABGELEITET]**.
- Die Platzierung (Entscheidung 22) entspricht „to the Side“ in VS Code; da gibt es nichts zu übernehmen.
- Die Rückfrage bei jeder offenen Shell ist strenger als bei VS Code. Wenn sie im Alltag stört, wäre die Erkennung von Kindprozessen der Weg (fragt nur, wenn etwas läuft). Das ändert Entscheidung 8.

---

## Vorschläge für Minimap

**⚠ ändert Entscheidung** heißt: Der Vorschlag ändert eine Entscheidung in `specs/shell.md`.

| Nr | Vorschlag | betrifft | Aufwand | Priorität | Begründung |
|---|---|---|---|---|---|
| 1 | Kürzel auf macOS `` ⌃⇧` `` statt `` ⌘⇧` `` | **⚠ ändert Entscheidung 17**; Ticket 33; `src/shared/menu-keys.ts` | S | hoch | `` ⇧⌘` `` ist ein Kürzel von macOS (Apple); VS Code nimmt Ctrl |
| 2 | Unix: „Prozessgruppe“ → SIGHUP an die Shell, dann SIGKILL an alle Prozesse der Sitzung | **⚠ ändert Entscheidung 15** (Wortlaut); Ticket 25, 30; `adapters/node-pty/unix.ts` | M | hoch | Jobs liegen in eigenen Prozessgruppen (POSIX); `kill(-pid)` träfe sie nicht |
| 3 | Windows: Job-Objekt je Shell im Helfer (natives Addon); bis dahin keine Zusage „kein Prozess lebt mehr“ | Entscheidung 15; Ticket 25, 30; `win32/host.ts` | L | hoch | Mit `useConptyDll` beendet node-pty nur die Pseudokonsole; `CTRL_CLOSE_EVENT` trifft nur, wer an der Konsole hängt |
| 4 | `shellEnvironment()` für alle Systeme: `ELECTRON_*`, `VSCODE_*`, fremde Terminal-Kennungen und `CLAUDECODE` weg, `TERM`/`COLORTERM`/Locale-Rückfall | Entscheidung 13 (setzt sie unter Unix erst um); Ticket 29; `platform/unix.ts`, `win32-launch.ts` | S | hoch | Unix bereinigt heute nichts; VS Code entfernt `ELECTRON_*`/`VSCODE_*` immer |
| 5 | Bremse für Shell-Ausgabe messen (`yes`, große Datei), bei Bedarf Bestätigung 100 000/5 000 | Ticket 21; `win32/host.ts`, `unix.ts`, `TerminalPane.vue` | M | hoch | Die Messung galt nur `claude attach`; xterm.js verwirft über ~50 MB |
| 6 | Shell als absoluten Pfad: pwsh (PATH, Program Files) → System32-powershell; Unix `$SHELL` → `userInfo().shell` → Standard, `/bin/false` abfangen | Entscheidung 5 (präzisiert); Ticket 29 | S | mittel | wie VS Code; ein bloßes `powershell` würde im PATH gesucht |
| 7 | Windows-Titel, die nur der Pfad der `.exe` sind, filtern oder kürzen | Entscheidung 11 (präzisiert); Ticket 34 | S | mittel | VS Code tut das; sonst steht womöglich der Pfad statt „Terminal · Ordner“ auf der Kachel (zu prüfen) |
| 8 | Enden unterscheiden: von Minimap beendet, Verbindung verloren, Start gescheitert, Signal; „Code n“ nur für echte Enden | **⚠ ändert Entscheidung 8** (mehr als zwei Zustände), präzisiert 10; Ticket 30; `shared/terminal.ts` | S | mittel | Der Port hat die Fakten schon; VS Code und Hyper behandeln den gescheiterten Start eigens |
| 9 | Unix: beim Beenden der App bis 3 s auf Shells warten | Ticket 25; `unix.ts` (`waitsForExitsOnQuit`) | S | mittel | Sonst stirbt die zweite Stufe mit der App |
| 10 | E2E mit 20 Kacheln inkl. Shells unter macOS (WebGL-Kontexte) | ADR 0003; Ticket 29 | S | mittel | 16 Kontexte je Fenster; der Spaltensprung kommt mit mehr Kacheln früher |
| 11 | `screenReaderMode` aus `app.isAccessibilitySupportEnabled()` | `TerminalPane.vue` | S | niedrig | VS Code tut das; xterm.js ist sonst für Screenreader stumm |
| 12 | Obergrenze für Neustarts des Helfers; Herzschlag nur, wenn ein Hänger nach dem Start beobachtet wird | ADR 0008; `win32/pty.ts` | S | niedrig | VS Code hört nach 5 auf; Minimap startet ohne Ende neu |
| 13 | Rückfrage nur bei laufendem Kindprozess | **⚠ ändert Entscheidung 8**; Ticket 30 | M | niedrig | Ruhiger, wie `confirmOnKill` in VS Code; braucht Prozessliste je System |
| 14 | Wiederverbinden über das Neuladen des Fensters (Ringpuffer, Frist) | **⚠ ändert Entscheidung 3**; „Offen für später“ | M | niedrig | Helfer und Hauptprozess überleben das Neuladen schon; VS Code tut es mit 60 s Frist |
| 15 | unicode11 erst nach Messung an Sessions | `TerminalPane.vue` | S | niedrig | VS Code nimmt Standard 11; ändert aber auch das Breitenmodell der Sessions |

## Quellen

VS Code (`microsoft/vscode` @ `4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea`), Quelltext-Links stehen im Text.

[vs-starter]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/platform/terminal/electron-main/electronPtyHostStarter.ts
[vs-hostservice]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/platform/terminal/node/ptyHostService.ts
[vs-ptyservice]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/platform/terminal/node/ptyService.ts
[vs-process]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/platform/terminal/node/terminalProcess.ts
[vs-common]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/platform/terminal/common/terminal.ts
[vs-buffering]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/platform/terminal/common/terminalDataBuffering.ts
[vs-profiles]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/platform/terminal/node/terminalProfiles.ts
[vs-platformconfig]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/platform/terminal/common/terminalPlatformConfiguration.ts
[vs-node-env]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/platform/terminal/node/terminalEnvironment.ts
[vs-childmon]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/platform/terminal/node/childProcessMonitor.ts
[vs-si]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/platform/terminal/common/xterm/shellIntegrationAddon.ts
[vs-processes]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/base/common/processes.ts
[vs-shell]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/base/node/shell.ts
[vs-powershell]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/base/node/powershell.ts
[vs-config]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/workbench/contrib/terminal/common/terminalConfiguration.ts
[vs-wb-env]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/workbench/contrib/terminal/common/terminalEnvironment.ts
[vs-instance]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/workbench/contrib/terminal/browser/terminalInstance.ts
[vs-xterm]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/workbench/contrib/terminal/browser/xterm/xtermTerminal.ts
[vs-actions]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/workbench/contrib/terminal/browser/terminalActions.ts
[vs-contrib]: https://github.com/microsoft/vscode/blob/4f21d7743e8fd587c9dcb4fce32d4a3fd0d367ea/src/vs/workbench/contrib/terminal/browser/terminal.contribution.ts

- Doku: [Terminal Basics][vs-doc-basics] · [Terminal Advanced][vs-doc-adv] · [Keybindings][vs-doc-keys]

[vs-doc-basics]: https://code.visualstudio.com/docs/terminal/basics
[vs-doc-adv]: https://code.visualstudio.com/docs/terminal/advanced
[vs-doc-keys]: https://code.visualstudio.com/docs/configure/keybindings

Andere Apps:
- Hyper: [app/session.ts][hyper-session]
- Tabby: [app/lib/pty.ts][tabby-pty] · [tabby-local/src/session.ts][tabby-session] · [tabby-electron/src/pty.ts][tabby-electron-pty]
- Wave: [pkg/shellexec/shellexec.go][wave-shellexec] · [frontend/app/view/term/termwrap.ts][wave-termwrap] · [go.mod][wave-gomod]

[hyper-session]: https://github.com/vercel/hyper/blob/890a332ed9c35ed87343647d3ec6611b8045b157/app/session.ts
[tabby-pty]: https://github.com/Eugeny/tabby/blob/4f0654da4b95ed5b68a34abd09e15d268535c82d/app/lib/pty.ts
[tabby-session]: https://github.com/Eugeny/tabby/blob/4f0654da4b95ed5b68a34abd09e15d268535c82d/tabby-local/src/session.ts
[tabby-electron-pty]: https://github.com/Eugeny/tabby/blob/4f0654da4b95ed5b68a34abd09e15d268535c82d/tabby-electron/src/pty.ts
[wave-shellexec]: https://github.com/wavetermdev/waveterm/blob/5f7f01821423e6196d4f1bad961e56c89a00be17/pkg/shellexec/shellexec.go
[wave-termwrap]: https://github.com/wavetermdev/waveterm/blob/5f7f01821423e6196d4f1bad961e56c89a00be17/frontend/app/view/term/termwrap.ts
[wave-gomod]: https://github.com/wavetermdev/waveterm/blob/5f7f01821423e6196d4f1bad961e56c89a00be17/go.mod

Bibliotheken, Plattformen, Normen:
- node-pty 1.2.0-beta.19, lokal: `node_modules/node-pty/README.md`, `lib/windowsPtyAgent.js`, `lib/unixTerminal.js`, `lib/terminal.js`, `src/unix/pty.cc`, `typings/node-pty.d.ts` (`useConpty` ist dort als „ignored“ markiert, #871)
- xterm.js 6.0.0, lokal: `node_modules/@xterm/xterm/typings/xterm.d.ts`; [Flow-Control-Anleitung][xterm-flow]
- Electron: [utilityProcess][el-utility]
- Microsoft: [ClosePseudoConsole][ms-closepc] · [HandlerRoutine (Fristen)][ms-handler] · [JOBOBJECT_BASIC_LIMIT_INFORMATION][ms-job]
- POSIX: [`_exit`][posix-exit]; GNU bash: [Signals][bash-signals] · [Bourne Shell Builtins (`exit`)][bash-exit]
- Apple: [Mac keyboard shortcuts][apple-keys]

[xterm-flow]: https://xtermjs.org/docs/guides/flowcontrol/
[el-utility]: https://www.electronjs.org/docs/latest/api/utility-process
[ms-closepc]: https://learn.microsoft.com/en-us/windows/console/closepseudoconsole
[ms-handler]: https://learn.microsoft.com/en-us/windows/console/handlerroutine
[ms-job]: https://learn.microsoft.com/en-us/windows/win32/api/winnt/ns-winnt-jobobject_basic_limit_information
[posix-exit]: https://pubs.opengroup.org/onlinepubs/9799919799/functions/_exit.html
[bash-signals]: https://www.gnu.org/software/bash/manual/html_node/Signals.html
[bash-exit]: https://www.gnu.org/software/bash/manual/html_node/Bourne-Shell-Builtins.html
[apple-keys]: https://support.apple.com/en-us/102650

Nicht geprüft: die Oberfläche von Hyper, Tabby und Wave (Teilungen, Kürzel, Rückfragen), Zed, Warp und Windows Terminal. Ebenso, auf welcher Taste das deutsche Windows-Layout `VK_OEM_3` hat, was Electron beim Beenden mit Hilfsprozessen tut, ob `pause()` mit dem mitgelieferten ConPTY den Erzeuger bremst und ob pwsh unter ConPTY beim Start einen Titel schickt. Die bash-Seite zu `exit` war nicht erreichbar.
