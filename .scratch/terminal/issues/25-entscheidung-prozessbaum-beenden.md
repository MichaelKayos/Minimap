# 25: Entscheidung: Beendet Minimap den ganzen Prozessbaum eines Terminals?

**What to build:** Das harte Beenden erreicht eine einzige PID. Unter Unix ist das über die Login-Shell die Shell, nicht `claude`, sodass `claude` vermutlich überleben kann; unter Windows schließt das erste Beenden nur die Konsole, und es gibt kein Job-Objekt. Unter Unix wartet die App beim Beenden nicht auf das Ende der Terminals.

**Type:** grilling

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.6. Plan: [Fundament](../../technik/specs/fundament.md), Welle 3.

## Entwurf

- Unix: `process.kill(pid)` (`node_modules/node-pty/lib/unixTerminal.js:228-230`, `adapters/node-pty/unix.ts:60`); die Shell startet `claude` ohne `exec` (`adapters/platform/unix.ts:148`). Wege: `exec` in der Startzeile, oder die Prozessgruppe signalisieren.
- Windows: `windowsPtyAgent.js:193-220` schließt die Konsole, `win32/process.ts:42-46` beendet eine PID. Weg: Job-Objekt. `terminal/10` meldet nach dem Beenden keine Reste.
- Beenden unter Unix: `unix.ts:72`, `quit-drain.ts:34`: kein Warten, der Zeitgeber fürs harte Beenden stirbt mit der App.
- Zu entscheiden: Zusage („nach `force` lebt kein Kind mehr“, mit Konformitätsfall) oder ausdrückliche Nicht-Zusage im Port. Grundsatz des Produkts: vorsichtig mit laufender Arbeit.
- Vorher messen: Bleibt `claude` nach `force` tatsächlich stehen? Unter macOS, Linux und Windows.

## Abnahmekriterien

- [ ] Die Messung steht im Ticket.
- [ ] Die Entscheidung steht am PTY-Port und, wenn sie das Verhalten ändert, als ADR.
- [ ] Folgetickets sind angelegt.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
- 2026-12-09: Die Research [Terminals einbetten](../research/terminal-einbettung-best-practices.md) (Abschnitt 3, Nr. 2, 3, 9, 12) beantwortet einen Teil: Mit `useConptyDll` beendet node-pty unter Windows nur die Pseudokonsole, Job-Objekte gibt es nicht; unter Unix liegen Jobs einer interaktiven Shell in eigenen Prozessgruppen. Für Shells ist entschieden: Job-Objekt je Shell, SIGHUP an die Shell und SIGKILL an die Sitzung, bis 3 s Warten beim Beenden (`shell.md`, Entscheidung 15). Die Messung für `claude` steht noch aus.
- 2026-12-10, entschieden: Zusage. Nach `force` lebt kein Prozess aus dem Terminal einer Session mehr, auf demselben Weg wie bei Shells (`shell.md`, Entscheidung 15): Unix SIGHUP an die Shell, nach 1 s SIGKILL an alle Prozesse ihrer Sitzung; Windows Job-Objekt aus dem eigenen N-API-Addon im PTY-Helfer. Die Messung, ob `claude` heute überlebt, ist der erste Schritt der Umsetzung, keine Voraussetzung der Entscheidung. Blockiert nur `terminal/43`.
