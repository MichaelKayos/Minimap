# 06: Umgebung für `claude` bereinigen

**Früher:** `windows-terminal/03`

**What to build:** `claude` bekommt unter Windows immer dieselbe Umgebung, egal ob Minimap aus dem Explorer, aus Windows Terminal oder aus dem Terminal von VS Code gestartet wurde. Heute erbt es `TERM_PROGRAM`, `WT_SESSION` und `VSCODE_*` des startenden Terminals. Claude Code schaltet danach Funktionen (Tastatur, Fortschritt, Links) und hält Minimap für ein Terminal, das es nicht ist. Ein unbekanntes `TERM_PROGRAM` kostete in einem Bericht 3 s beim Start (claude-code #98832).

Alles in `claudeEnvironment` (damals `platform/windows.ts`, heute `adapters/platform/win32.ts`), für die PTY und für Aufrufe über Pipes:

1. **Entfernen:** `TERM_PROGRAM`, `TERM_PROGRAM_VERSION`, `WT_SESSION`, `WT_PROFILE_ID`, alles mit `VSCODE_`, `MSYSTEM`, `ConEmuANSI`, `ANSICON`. Dazu `NO_COLOR` und `FORCE_COLOR`: Ein geerbtes `NO_COLOR=1` macht das Terminal schwarz-weiß (Befund D0 auf Maschine 2, Ticket [`terminal/03`](03-terminal-farben-unter-windows.md)). Minimap ist das Terminal und kann Farben, die Vorgabe einer fremden Shell gilt hier nicht.
2. **Setzen:** weiter `TERM=xterm-256color` und `COLORTERM=truecolor`. Neu `FORCE_HYPERLINK=1` (xterm.js kann OSC 8, die Oberfläche hat schon einen `linkHandler`).
3. **Prüfen und nur bei Wirkung setzen:** `CLAUDE_CODE_SCROLL_SPEED=3`. xterm.js schickt ein Ereignis je Raste des Mausrads, die Doku von Claude Code empfiehlt den Wert für solche Terminals. Vorher mit echtem `claude` prüfen, ob die Variable der `attach`-Seite oder dem Hintergrund-Dienst gelten muss.
4. **Nicht setzen:** ein fremdes `TERM_PROGRAM` (etwa `vscode` oder `windows-terminal`). `CLAUDE_CODE_FORCE_SYNC_OUTPUT`: Mit dem mitgelieferten ConPTY kam synchronisierte Ausgabe in der Messung ohne Zwang an.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Unit-Test: Aus einer Umgebung mit `TERM_PROGRAM=vscode`, `WT_SESSION` und `VSCODE_PID` wird eine ohne diese Variablen, mit `TERM`, `COLORTERM` und `FORCE_HYPERLINK`
- [x] Unit-Test: `NO_COLOR=1` und `FORCE_COLOR=0` in der Ausgangsumgebung kommen bei `claude` nicht an
- [x] Mit echtem `claude`: Minimap aus einer Shell mit `NO_COLOR=1` gestartet zeigt eine Session farbig, auch nach dem ersten Neuzeichnen
- [x] Mit echtem `claude`: Aus dem Terminal von VS Code gestartet (`npm run dev`) verhält sich eine Session wie aus dem Explorer gestartet
- [x] Das Ergebnis der Prüfung zu `CLAUDE_CODE_SCROLL_SPEED` steht unter „Comments“, mit der Entscheidung
- [x] Unter macOS ändert sich nichts: `platform/index.ts` bleibt unberührt (Datei von damals, die macOS-Seite liegt heute in `adapters/platform/darwin.ts`; nur durch Unit-Tests belegt, nach der Beta nicht neu geprüft)

## Comments

- Maschine 2 (3. Dezember 2026, `claude` 2.1.335): `NO_COLOR=1` kam aus der Shell von Claude Code, aus der Minimap gestartet wurde. Mit der Variable in der Umgebung von `claude attach` blieben höchstens die Farben des ersten Bildes, danach zeichnete `attach` ohne Farben neu. `TERM` zu setzen änderte nichts. Auf Maschine 1 (`claude` 2.1.322) blieben die Farben trotz `NO_COLOR=1`; ob das an der Version liegt, ist offen. Dieses Ticket schließt damit auch das Kriterium „Abhilfe“ in `terminal/03`.
- Zu klären beim Umsetzen: ob `NO_COLOR` auch beim Start über Pipes (`claude --bg`) stört. Laut Befund kamen dort trotzdem Farben an. `claudeEnvironment` gilt für beide Wege, das Entfernen schadet also nicht.
- `CLAUDECODE` und `CLAUDE_CODE_ENTRYPOINT` aus einer umgebenden Claude-Code-Session (Entwicklung mit `npm run dev` aus Claude Code heraus) können ebenfalls durchsickern. Prüfen, ob sie stören, und dann mit entfernen.
- `NO_COLOR`/`FORCE_COLOR` schon umgesetzt in e69f336 (`claudeEnvironment`, ohne Rücksicht auf Groß- und Kleinschreibung, mit Unit-Test). Geprüft auf Maschine 2: Minimap aus einer Shell mit `NO_COLOR=1` zeigt die Session farbig, auch nach dem Neuzeichnen (136 Truecolor-Folgen in der PTY-Ausgabe). Der Rest dieses Tickets ist offen.
- Umgesetzt 4. Dezember 2026 in `claudeEnvironment`: entfernt `TERM_PROGRAM`, `TERM_PROGRAM_VERSION`, `WT_SESSION`, `WT_PROFILE_ID`, alles mit `VSCODE_`, `MSYSTEM`, `ConEmuANSI`, `ANSICON`, dazu `CLAUDECODE` und `CLAUDE_CODE_ENTRYPOINT` (beschreiben eine umgebende Session von Claude Code, nicht Minimap; `CLAUDE_CONFIG_DIR` bleibt). Setzt `FORCE_HYPERLINK=1`. Alles ohne Rücksicht auf Groß- und Kleinschreibung. `platform/index.ts` unberührt (Stand damals; die Datei gibt es seit Architektur 16 nicht mehr).
- Echt geprüft (Maschine 1, `claude` 2.1.336): Minimap mit `TERM_PROGRAM=vscode`, `VSCODE_PID`, `VSCODE_INJECTION`, `WT_SESSION`, `NO_COLOR=1`, `CLAUDECODE=1` und `CLAUDE_CODE_ENTRYPOINT` gestartet. Eine neue Session startet und zeigt dasselbe farbige Bild wie aus dem Explorer gestartet.
- Offen: `CLAUDE_CODE_SCROLL_SPEED` ist nicht geprüft und darum nicht gesetzt (Regel „nur bei Wirkung setzen“). Zu prüfen in einer Session mit langem Verlauf: Mausrad im Vollbild mit und ohne Variable, einmal nur beim `attach`, einmal nur beim Start mit `--bg`. Darum bleibt der Status.
- `CLAUDE_CODE_SCROLL_SPEED` geprüft in `terminal/16` (2026-12-04, `claude` 2.1.336): Mausrad im Vollbild ohne Variable 3 Zeilen je Raste. Mit `=3` und `=10` beim `attach` unverändert 3. Für den Start mit `--bg` setzt Minimap die Umgebung nicht durch: Neue Sessions startet der laufende `claude daemon` mit seiner eigenen Umgebung. **Entscheidung: nicht setzen.** Damit ist dieses Ticket fertig.
