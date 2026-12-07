# 04: Messlatte: Zeiten und Rohdaten aufzeichnen

**Früher:** `windows-terminal/01`

**What to build:** Bevor etwas geändert wird, steht fest, wie lange Start, Anhängen und Größenänderung heute dauern. Dieselbe Messung zeigt nach jedem Ticket, was es gebracht hat. Bezug: [Plan](../specs/windows-terminal.md), Abschnitt 6, und [Recherche](../specs/windows-terminal-research.md), Abschnitt 1.

1. **Zeiten in der App.** Die Aufzeichnung (`performance.ts`, Menü „Diagnose“) kennt schon `sessions:start.*` und `terminal:conpty-start`. Dazu kommen je Terminal:
   - `terminal:first-output`: Start der PTY bis zum ersten Stück Ausgabe.
   - `terminal:settled`: Start der PTY bis das Bild steht (Regel wie in Ticket 06).
   - `terminal:resize`: Zahl der Größenänderungen an die PTY, je Sekunde gezählt.
   - `terminal:kill`: `kill` bis zum Ende des Prozesses.
   Keine Inhalte aus dem Terminal, nur Zeiten, Zähler und Bytes.
2. **Skript für den Vergleich.** `scripts/measure-terminal.mjs <vertrauter Ordner>` wie `diagnose-terminal-colors.mjs`: startet eine Session ohne Nachricht, hängt sich an, einmal mit eingebautem und einmal mit mitgeliefertem ConPTY (`useConptyDll`), ändert zweimal die Größe, beendet die Session. Es beantwortet DA1 (`ESC[c` → `ESC[?1;2c`) wie xterm.js, sonst wartet das mitgelieferte ConPTY 3 s. Ausgabe: erstes Byte, Aufbau fertig, Bytes je Größenänderung, Zahl von `ESC[2J`, `ESC[?25l/h`, `ESC[?2026h/l`.
3. **Ausgangswerte festhalten.** Eine Aufzeichnung mit der heutigen App: eine neue Session starten, eine Umgebung mit mindestens fünf Sessions öffnen, zehn Sekunden am Fensterrand ziehen. Die Werte kommen in die Tabelle im Plan („Heute“) und unter „Comments“.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Die Aufzeichnung enthält `terminal:first-output`, `terminal:settled`, `terminal:resize` und `terminal:kill`, ohne Inhalte aus dem Terminal
- [x] `scripts/measure-terminal.mjs` läuft unter Windows und gibt die Werte für beide ConPTY als JSON aus
- [x] Die Ausgangswerte von Maschine 1 stehen in der Tabelle in `spec.md` Abschnitt 6 und unter „Comments“
- [x] Zeit und Speicher eines `utilityProcess` je Terminal sind gemessen (`app.getAppMetrics`, schon in der Aufzeichnung)
- [x] Unter macOS ändert sich nichts außer den neuen Zeiten in der Aufzeichnung (nur durch Unit-Tests belegt, nach der Beta nicht neu geprüft)

## Comments

- Erste Werte aus der Recherche (3. Dezember 2026, Maschine 1, außerhalb der App gemessen): `claude --bg` 2,4 s. Erstes Anhängen: erstes Byte 1,4 s, Aufbau 7,6 s. Späteres Anhängen: 0,1 s und 1,0 s. `claude stop` 1,0 s. `pty.spawn` blockiert rund 70 bis 130 ms.
- `claude --bg` verlangt einen Ordner, dem Claude Code vertraut. `D:\Projects\Minimap` war es bei der Recherche nicht, `D:\Projects\test` schon.
- Umgesetzt 4. Dezember 2026: `src/main/terminal-timings.ts` (Zeiten, Zähler, Bytes, ohne Aufzeichnung nichts), die Regel „das Bild steht“ als `src/shared/screen-settle.ts` (für Ticket 06 wiederverwendbar), `scripts/measure-terminal.mjs`. macOS: nur die neuen Zeiten, und nur bei laufender Aufzeichnung (Unit-Test „tut ohne laufende Aufzeichnung nichts“). Unter macOS selbst nicht ausgeführt, das bleibt Ticket 10.
- **Skript, Maschine 1** (`claude` 2.1.336, node-pty 1.1.0): `claude --bg` 2,1 s. Erstes Anhängen (eingebaut): erstes Byte 176 ms, Aufbau 3,4 s, 9982 Bytes. Späteres Anhängen eingebaut / mitgeliefert: erstes Byte 79 / 187 ms, Aufbau 0,8 / 1,0 s, 2624 / 2165 Bytes, `ESC[2J` 3 / 2, Schreibmarke aus 3 / 3. Bytes je Größenänderung 2717 und 4206 / 2083 und 3023. `kill` bis Ende 84 / 83 ms. `pty.spawn` blockiert 60 / 172 ms. Das mitgelieferte fragt DA1 nach 188 ms, mit Antwort keine Wartezeit. Beim eingebauten meldet node-pty nach `kill` „AttachConsole failed“ (bekannt, #965).
- **Aufzeichnung in der App, Maschine 1** (gebaut, mit bereinigter Umgebung gestartet, Umgebung `D:\Projects\test` mit fünf Sessions, eine davon neu gestartet): `terminal:conpty-start` 480 bis 600 ms, `terminal:attach` 460 bis 780 ms, `terminal:first-output` 550 bis 670 ms, `terminal:settled` 710 bis 820 ms. `sessions:start` 0,9 s. Größe: 10 s lang über `MoveWindow` alle 16 ms geändert (Ziehen am Rand ließ sich per Fernsteuerung nicht greifen), je Terminal 5 bis 8 Größenänderungen je Sekunde an die PTY. Hauptprozess p99 je Sekunde: Median 35 ms, schlimmste 257 ms. Je Terminal ein `utilityProcess` mit rund 57 bis 64 MB Arbeitsspeicher (35 bis 39 MB privat), fast keine CPU in Ruhe.
- Befund für Ticket 06: `terminal:settled` kam in allen fünf Fällen nach dem ersten Stück von 16 Bytes („Attaching…“) und 150 ms Ruhe. Die Regel greift dort zu früh, weil `claude attach` nach „Attaching…“ eine Pause macht. Ticket 06 muss das erste Stück „Attaching…“ nicht als Bild zählen oder die Ruhe erst nach mehr Ausgabe messen.
