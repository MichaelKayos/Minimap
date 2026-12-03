# 03: Umgebung für `claude` bereinigen

**What to build:** `claude` bekommt unter Windows immer dieselbe Umgebung, egal ob Minimap aus dem Explorer, aus Windows Terminal oder aus dem Terminal von VS Code gestartet wurde. Heute erbt es `TERM_PROGRAM`, `WT_SESSION` und `VSCODE_*` des startenden Terminals. Claude Code schaltet danach Funktionen (Tastatur, Fortschritt, Links) und hält Minimap für ein Terminal, das es nicht ist. Ein unbekanntes `TERM_PROGRAM` kostete in einem Bericht 3 s beim Start (claude-code #98832).

Alles in `claudeEnvironment` (`platform/windows.ts`), für die PTY und für Aufrufe über Pipes:

1. **Entfernen:** `TERM_PROGRAM`, `TERM_PROGRAM_VERSION`, `WT_SESSION`, `WT_PROFILE_ID`, alles mit `VSCODE_`, `MSYSTEM`, `ConEmuANSI`, `ANSICON`.
2. **Setzen:** weiter `TERM=xterm-256color` und `COLORTERM=truecolor`. Neu `FORCE_HYPERLINK=1` (xterm.js kann OSC 8, die Oberfläche hat schon einen `linkHandler`).
3. **Prüfen und nur bei Wirkung setzen:** `CLAUDE_CODE_SCROLL_SPEED=3`. xterm.js schickt ein Ereignis je Raste des Mausrads, die Doku von Claude Code empfiehlt den Wert für solche Terminals. Vorher mit echtem `claude` prüfen, ob die Variable der `attach`-Seite oder dem Hintergrund-Dienst gelten muss.
4. **Nicht setzen:** ein fremdes `TERM_PROGRAM` (etwa `vscode` oder `windows-terminal`). `CLAUDE_CODE_FORCE_SYNC_OUTPUT`: Mit dem mitgelieferten ConPTY kam synchronisierte Ausgabe in der Messung ohne Zwang an.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Unit-Test: Aus einer Umgebung mit `TERM_PROGRAM=vscode`, `WT_SESSION` und `VSCODE_PID` wird eine ohne diese Variablen, mit `TERM`, `COLORTERM` und `FORCE_HYPERLINK`
- [ ] Mit echtem `claude`: Aus dem Terminal von VS Code gestartet (`npm run dev`) verhält sich eine Session wie aus dem Explorer gestartet
- [ ] Das Ergebnis der Prüfung zu `CLAUDE_CODE_SCROLL_SPEED` steht unter „Comments“, mit der Entscheidung
- [ ] Unter macOS ändert sich nichts: `platform/index.ts` bleibt unberührt

## Comments

- `CLAUDECODE` und `CLAUDE_CODE_ENTRYPOINT` aus einer umgebenden Claude-Code-Session (Entwicklung mit `npm run dev` aus Claude Code heraus) können ebenfalls durchsickern. Prüfen, ob sie stören, und dann mit entfernen.
