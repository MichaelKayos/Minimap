# 01: Messlatte: Zeiten und Rohdaten aufzeichnen

**What to build:** Bevor etwas geändert wird, steht fest, wie lange Start, Anhängen und Größenänderung heute dauern. Dieselbe Messung zeigt nach jedem Ticket, was es gebracht hat. Bezug: [Plan](../spec.md), Abschnitt 6, und [Recherche](../research.md), Abschnitt 1.

1. **Zeiten in der App.** Die Aufzeichnung (`performance.ts`, Menü „Diagnose“) kennt schon `sessions:start.*` und `terminal:conpty-start`. Dazu kommen je Terminal:
   - `terminal:first-output`: Start der PTY bis zum ersten Stück Ausgabe.
   - `terminal:settled`: Start der PTY bis das Bild steht (Regel wie in Ticket 06).
   - `terminal:resize`: Zahl der Größenänderungen an die PTY, je Sekunde gezählt.
   - `terminal:kill`: `kill` bis zum Ende des Prozesses.
   Keine Inhalte aus dem Terminal, nur Zeiten, Zähler und Bytes.
2. **Skript für den Vergleich.** `scripts/measure-terminal.mjs <vertrauter Ordner>` wie `diagnose-terminal-colors.mjs`: startet eine Session ohne Nachricht, hängt sich an, einmal mit eingebautem und einmal mit mitgeliefertem ConPTY (`useConptyDll`), ändert zweimal die Größe, beendet die Session. Es beantwortet DA1 (`ESC[c` → `ESC[?1;2c`) wie xterm.js, sonst wartet das mitgelieferte ConPTY 3 s. Ausgabe: erstes Byte, Aufbau fertig, Bytes je Größenänderung, Zahl von `ESC[2J`, `ESC[?25l/h`, `ESC[?2026h/l`.
3. **Ausgangswerte festhalten.** Eine Aufzeichnung mit der heutigen App: eine neue Session starten, eine Umgebung mit mindestens fünf Sessions öffnen, zehn Sekunden am Fensterrand ziehen. Die Werte kommen in die Tabelle im Plan („Heute“) und unter „Comments“.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Die Aufzeichnung enthält `terminal:first-output`, `terminal:settled`, `terminal:resize` und `terminal:kill`, ohne Inhalte aus dem Terminal
- [ ] `scripts/measure-terminal.mjs` läuft unter Windows und gibt die Werte für beide ConPTY als JSON aus
- [ ] Die Ausgangswerte von Maschine 1 stehen in der Tabelle in `spec.md` Abschnitt 6 und unter „Comments“
- [ ] Zeit und Speicher eines `utilityProcess` je Terminal sind gemessen (`app.getAppMetrics`, schon in der Aufzeichnung)
- [ ] Unter macOS ändert sich nichts außer den neuen Zeiten in der Aufzeichnung

## Comments

- Erste Werte aus der Recherche (3. Dezember 2026, Maschine 1, außerhalb der App gemessen): `claude --bg` 2,4 s. Erstes Anhängen: erstes Byte 1,4 s, Aufbau 7,6 s. Späteres Anhängen: 0,1 s und 1,0 s. `claude stop` 1,0 s. `pty.spawn` blockiert rund 70 bis 130 ms.
- `claude --bg` verlangt einen Ordner, dem Claude Code vertraut. `D:\Projects\Minimap` war es bei der Recherche nicht, `D:\Projects\test` schon.
