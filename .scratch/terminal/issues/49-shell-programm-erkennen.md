# 49: Erkennen, ob in der Shell ein Programm läuft

**What to build:** Minimap weiß je Shell, ob in ihr gerade ein Programm läuft (ein Kindprozess der Shell). Das steuert nur die Rückfragen beim Schließen und Beenden; angezeigt wird es nicht.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidung 8 und 9. Research: [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Abschnitt 7, Nr. 13 (VS Code `terminal.integrated.confirmOnKill`, Prozessliste je System).

## Abnahmekriterien

- [ ] Je Shell gibt es die Frage „läuft ein Programm?“: Windows über die Prozessliste unter der Shell (oder das Job-Objekt aus Entscheidung 15), macOS und Linux über die Kinder der Shell-PID.
- [ ] Die Antwort kostet bei 20 Shells keine spürbare Zeit; sie wird erst beim Schließen oder Beenden geholt, nicht laufend.
- [ ] Kann Minimap es nicht feststellen, gilt „läuft“ (lieber einmal zu viel fragen).
- [ ] Tests mit Fake-Prozessliste je System.
- [ ] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-10, Triage: Gebaut wird die Frage an einer Stelle für alle Nutzer: `PtyHandle.processes()` im PTY-Port (die Prozesse unter dem Prozess eines Terminals, flachste bzw. älteste zuerst; `undefined` = nicht feststellbar; nach dem Ende `[]`), die Entscheidung als reine Funktion `shellProgram` in `src/shared/terminal/shell-program.ts` (Fälle in `fixtures/shell-program/`), im Hauptprozess `terminals.shellPrograms({ owner?, shellId? })` für alle offenen Shells zugleich (Beenden der App und Schließen des Fensters, Ticket 44), für die Oberfläche die Anfrage `shell.program` (shellId → Antwort) und `program(id)` im Store `stores/shells.ts` (Ticket 43).
- 2026-12-10, Triage: Die Antwort ist `{ running: false }` oder `{ running: true, command? }`. `command` ist der Befehl ohne Ordner („npm run dev“, „python3 manage.py runserver“), wenn er bekannt ist; Ticket 43 braucht eine Rückfrage ohne Namen für den Fall, dass er fehlt (immer unter Windows bis Ticket 25, siehe unten). Nicht feststellbar gilt als laufend, ohne Namen. Eine Shell, die nicht (mehr) offen ist oder die das Fenster nicht kennt, hat kein Programm: Sie läuft nicht, also gibt es nichts zu verlieren.
- 2026-12-10, Triage: Wie `confirmOnKill`/`ignoreProcessNames` in VS Code zählen Shells in der Shell (`bash`, `zsh`, `cmd`, `pwsh` …) nicht selbst, nur was in ihnen läuft, und Helfer der Eingabezeile (`gitstatusd` von powerlevel10k, `starship`, `oh-my-posh`) gar nicht; sonst fragte jede zsh mit powerlevel10k bei jedem Schließen. Ein Hintergrund-Job zählt.
- 2026-12-10, Triage: macOS und Linux: ein `ps -A -ww -o pid=,ppid=,args=` für alle Shells, die zugleich fragen, daraus die Nachkommen der Shell-PID (`src/main/adapters/node-pty/process-list.ts`); `ps` darf 2 s brauchen, sonst nicht feststellbar. Die Zeit unter macOS und Linux ist noch nicht gemessen (hier nur Windows); 20 Shells kosten ein einziges `ps`.
- 2026-12-10, Triage, Windows: Gemessen auf dieser Maschine (Windows 11, 20 Shells mit `powershell.exe` über node-pty 1.2.0-beta.19 und das mitgelieferte ConPTY). Die Liste der Konsole (`conpty_console_list.node`, liegt node-pty bei; `FreeConsole`/`AttachConsole`/`GetConsoleProcessList`) findet die Programme richtig (etwa `ping` und `cmd` in der Shell) und kostet für 20 Shells 83 bis 285 ms in einem Prozess. Sie muss aber in einem eigenen Prozess laufen (das Anhängen an die Konsole setzte den Helfer Strg+C und dem Schließen der Konsole aus), und `child_process.fork` scheidet aus, weil das Paket `runAsNode: false` setzt. Ein `utilityProcess` startet hier in 1,8 bis 2,6 s (der erste 4 bis 5 s), auch ohne Shells: zu spürbar für das Schließen einer Kachel. `tasklist` brauchte 5 bis 21 s. `@vscode/windows-process-tree` (MIT, 16 MB entpackt) baut bei der Installation mit `node-gyp`, ohne Prebuilds. Darum antwortet Windows bis Ticket 25 „nicht feststellbar“ (gilt als laufend, jede offene Shell fragt beim Schließen), und das Job-Objekt aus Entscheidung 15 im eigenen N-API-Addon des Helfers nennt die Prozesse dann (`QueryInformationJobObject` mit `JobObjectBasicProcessIdList`, Name über `QueryFullProcessImageNameW`, etwa 1 ms). Die Naht dafür ist `processes` in `windowsPty` (`src/main/adapters/node-pty/win32/pty.ts`); eine Nachricht an den Helfer gibt es noch nicht. Ticket 43 ist ohnehin durch 25 blockiert, die Lücke erreicht also keinen Nutzer.
