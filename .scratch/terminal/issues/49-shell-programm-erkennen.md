---
stage: verify
---

# 49: Erkennen, ob in der Shell ein Programm läuft

**What to build:** Minimap weiß je Shell, ob in ihr gerade ein Programm läuft (ein Kindprozess der Shell). Das steuert nur die Rückfragen beim Schließen und Beenden; angezeigt wird es nicht.

**Type:** task

**Blocked by:** 42

**Status:** ready-for-agent

Plan: [Shell](../specs/shell.md), Entscheidung 8 und 9. Research: [Terminals einbetten](../research/terminal-einbettung-best-practices.md), Abschnitt 7, Nr. 13 (VS Code `terminal.integrated.confirmOnKill`, Prozessliste je System).

## Abnahmekriterien

- [x] Je Shell gibt es die Frage „läuft ein Programm?“: Windows über die Prozessliste unter der Shell (oder das Job-Objekt aus Entscheidung 15), macOS und Linux über die Kinder der Shell-PID.
- [ ] Die Antwort kostet bei 20 Shells keine spürbare Zeit; sie wird erst beim Schließen oder Beenden geholt, nicht laufend.
- [x] Kann Minimap es nicht feststellen, gilt „läuft“ (lieber einmal zu viel fragen).
- [x] Tests mit Fake-Prozessliste je System.
- [x] `npm run check` und `npm run quality:change` grün.

## Comments

- 2026-12-10, Triage: Gebaut wird die Frage an einer Stelle für alle Nutzer: `PtyHandle.processes()` im PTY-Port (die Prozesse unter dem Prozess eines Terminals, flachste bzw. älteste zuerst; `undefined` = nicht feststellbar; nach dem Ende `[]`), die Entscheidung als reine Funktion `shellProgram` in `src/shared/terminal/shell-program.ts` (Fälle in `fixtures/shell-program/`), im Hauptprozess `terminals.shellPrograms({ owner?, shellId? })` für alle offenen Shells zugleich (Beenden der App und Schließen des Fensters, Ticket 44), für die Oberfläche die Anfrage `shell.program` (shellId → Antwort) und `program(id)` im Store `stores/shells.ts` (Ticket 43).
- 2026-12-10, Triage: Die Antwort ist `{ running: false }` oder `{ running: true, command? }`. `command` ist der Befehl ohne Ordner („npm run dev“, „python3 manage.py runserver“), wenn er bekannt ist; Ticket 43 braucht eine Rückfrage ohne Namen für den Fall, dass er fehlt (unter Windows immer, solange der Weg dort offen ist, siehe unten). Nicht feststellbar gilt als laufend, ohne Namen. Eine Shell, die nicht (mehr) offen ist oder die das Fenster nicht kennt, hat kein Programm: Sie läuft nicht, also gibt es nichts zu verlieren.
- 2026-12-10, Triage: Wie `confirmOnKill` in VS Code zählt ein Kindprozess der Shell. Eine Shell zum Tippen in der Shell (`bash`, `zsh -l`, `cmd`, `pwsh -NoLogo` …, nur mit Schaltern) zählt nicht selbst, nur was in ihr läuft; eine Shell mit Skript oder `-c`/`/c` zählt (ein Installer, der auf eine Eingabe wartet). Helfer der Eingabezeile (`gitstatusd` von powerlevel10k, `starship`, `oh-my-posh`) zählen gar nicht; sonst fragte jede zsh mit powerlevel10k bei jedem Schließen. Ein Hintergrund-Job zählt.
- 2026-12-10, Triage: macOS und Linux: ein `ps -A -ww -o pid=,ppid=,args=` für alle Shells, die zugleich fragen, daraus die Nachkommen der Shell-PID (`src/main/adapters/node-pty/process-list.ts`); `ps` darf 2 s brauchen, sonst nicht feststellbar. Die Zeit unter macOS und Linux ist noch nicht gemessen (hier nur Windows); 20 Shells kosten ein einziges `ps`.
- 2026-12-10, Windows offen, Entscheidung nötig: Unter Windows ist das erste Kriterium noch nicht erfüllt. `processes` in `windowsPty` (`src/main/adapters/node-pty/win32/pty.ts`) antwortet „nicht feststellbar“; das gilt als laufend, jede offene Shell fragt beim Schließen. Gemessen auf dieser Maschine (Windows 11, 20 Shells mit `powershell.exe` über node-pty 1.2.0-beta.19 und das mitgelieferte ConPTY):
  - Die Liste der Konsole (`conpty_console_list.node`, liegt node-pty bei; `FreeConsole`/`AttachConsole`/`GetConsoleProcessList`) findet die Programme richtig (etwa `ping` und `cmd` in der Shell), auch aus einem `utilityProcess` ohne Konsole, und kostet für 20 Shells 83 bis 285 ms. Sie nennt nur PIDs, keine Namen. Sie muss in einem eigenen Prozess laufen: Das Anhängen an die Konsole setzte den Helfer dem Strg+C und dem Schließen dieser Konsole aus. `child_process.fork` scheidet aus, weil das Paket `runAsNode: false` setzt; ein `utilityProcess` startet hier in 1,8 bis 2,6 s (der erste 4 bis 5 s), auch ohne Shells, zu spürbar für das Schließen einer Kachel.
  - `tasklist` brauchte 5 bis 21 s.
  - `@vscode/windows-process-tree` (MIT, 16 MB entpackt) baut bei der Installation mit `node-gyp`, ohne Prebuilds.
  - Wege: (a) ein Prozess für die Liste der Konsole, der mit der ersten Shell startet und bleibt, bis die letzte endet (ein Prozess mehr, Antwort in 83 bis 285 ms, ohne Namen); (b) eine Abfrage im N-API-Addon aus Ticket 25 (Job-Objekt je Shell, Entscheidung 15), etwa `QueryInformationJobObject` mit `JobObjectBasicProcessIdList` und Namen über `QueryFullProcessImageNameW`, nicht gemessen; (c) `@vscode/windows-process-tree` mit eigenem Prebuild. Ticket 25 nennt eine solche Abfrage bisher nicht; Ticket 44 ist nicht durch 25 blockiert. Wer entscheidet, legt fest, welcher Weg und in welchem Ticket.
  - Für (b) und (c): Mit dem Namen allein ist eine Shell zum Tippen (`cmd.exe`) nicht von einer mit Befehl zu unterscheiden und zählt nicht; `npm` unter Windows startet `cmd.exe /d /s /c …`. Mit Namen allein wäre ein Programm darunter (`node.exe`) das, was zählt.
- 2026-12-10, Integration (`feature/terminal-shell`): Windows über Weg (b). `processes` in `windowsPty` fragt jetzt das Job-Objekt aus terminal/25 (dieselbe Abfrage wie `WindowsPtyPort.jobProcesses`, Grenze 2 s, ohne Addon `undefined`), mit Dateinamen wie `node.exe`; zwei Fälle dazu in `fixtures/shell-program/cases.json`. `ps` unter macOS und Linux mit je einem `-o` je Spalte (`-o pid= -o ppid= -o args=`), wie `session-groups.ts` aus terminal/25: Nach POSIX gilt nach `=` der Rest als Überschrift.
- 2026-12-10, Übergabe in die Prüfspalte (`feature/terminal-shell`, nach dem Merge mit `origin/feature/new-areas-codebase-quality-session-templates` bis 31e2ce0b): `npm run check` grün (574 Testdateien, 6616 Tests bestanden, 29 übersprungen; Lint 0 Fehler; Budget und fallow ohne Befund, Deckel 34 von 39). `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen sperrenden Befund (drei geerbte Befunde wurden schlechter, nur Warnung: `tests/pty/programs.ts` `printed`, `SessionPicker.vue` `<template>`, `SessionTree.vue` `startsOf`). E2E fake: 165 Fälle bestanden, 0 übersprungen (`npm run build:e2e`, `node tests/e2e/run.mjs --stage=fake`; im ersten vollen Lauf scheiterte einmal `06-rueckfragen` „erklärt jede Berechtigung …“ beim Warten auf das neue Fenster, allein 4 von 4 grün, im zweiten vollen Lauf grün). Manuelle Prüfungen: `terminal/57`; Bau des Addons im CI: `terminal/58`.
  Offen: die Zeit bei 20 Shells unter macOS und Linux. Gemessen ist nur Windows (Job-Objekt, 20 Abfragen im Median 15,6 ms, terminal/25); unter Linux nur `ps` ohne Befehlszeilen (rund 7 ms), nicht das `ps -A -ww -o pid=,ppid=,args=` des Codes; macOS gar nicht. Nebenbei: `about` in `fixtures/shell-program/process-lists.json` nennt den Weg unter Windows noch offen; veraltet.
- 2026-12-10, nach dem Merge bis f800dc9a (Prozessbaum bei `force`/`shutdown` je `tree`, terminal/54 eingearbeitet): `npm run check` grün (585 Testdateien, 6724 Tests bestanden, 29 übersprungen; Deckel 33 von 37 und 27 von 27), `quality:change` ohne neuen sperrenden Befund, E2E fake 167 bestanden, 0 übersprungen; `test:pty` im Docker (Linux): Konformität 51 von 51.
