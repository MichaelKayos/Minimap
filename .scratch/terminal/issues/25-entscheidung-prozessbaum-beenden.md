---
stage: verify
---

# 25: Entscheidung: Beendet Minimap den ganzen Prozessbaum eines Terminals?

**What to build:** Das harte Beenden erreicht eine einzige PID. Unter Unix ist das über die Login-Shell die Shell, nicht `claude`, sodass `claude` vermutlich überleben kann; unter Windows schließt das erste Beenden nur die Konsole, und es gibt kein Job-Objekt. Unter Unix wartet die App beim Beenden nicht auf das Ende der Terminals.

**Type:** grilling

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.6. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 3.

## Entwurf

- Unix: `process.kill(pid)` (`node_modules/node-pty/lib/unixTerminal.js:228-230`, `adapters/node-pty/unix.ts:60`); die Shell startet `claude` ohne `exec` (`adapters/platform/unix.ts:148`). Wege: `exec` in der Startzeile, oder die Prozessgruppe signalisieren.
- Windows: `windowsPtyAgent.js:193-220` schließt die Konsole, `win32/process.ts:42-46` beendet eine PID. Weg: Job-Objekt. `terminal/10` meldet nach dem Beenden keine Reste.
- Beenden unter Unix: `unix.ts:72`, `quit-drain.ts:34`: kein Warten, der Zeitgeber fürs harte Beenden stirbt mit der App.
- Zu entscheiden: Zusage („nach `force` lebt kein Kind mehr“, mit Konformitätsfall) oder ausdrückliche Nicht-Zusage im Port. Grundsatz des Produkts: vorsichtig mit laufender Arbeit.
- Vorher messen: Bleibt `claude` nach `force` tatsächlich stehen? Unter macOS, Linux und Windows.

## Messung

Vor der Umsetzung, 2026-12-10. Programme: ein Kind (`node`), das einen Enkel startet und `PIDS`/`survivor <PID>` meldet.

**Windows 11 (diese Maschine), node-pty 1.2.0-beta.19 mit mitgeliefertem ConPTY, direkt über node-pty, nicht über den Adapter.** Abfolge wie im Helfer: erst `kill()` der PTY (schließt die Pseudokonsole), 1 s später `process.kill(pid)` als `force`.

| Fall | nach dem Schließen (1 s) | nach `force` (1 s, 5 s) |
| --- | --- | --- |
| Kind direkt, Enkel an der Konsole | Kind und Enkel weg; Ende nach rund 100 ms | weg |
| `cmd.exe /c` → Kind → Enkel an der Konsole | alle drei weg; Ende nach rund 90 ms | weg |
| Enkel mit `SIGHUP`-Handler | weg (Windows beendet nach `CTRL_CLOSE_EVENT`) | weg |
| Enkel mit `detached: true` | **Enkel lebt** | **Enkel lebt** nach 5 s |
| `claude.exe` interaktiv (ohne eigene Kinder) | weg | weg |

Das `force` traf in allen Fällen eine PID, die schon weg war; es hatte keine Wirkung. Damit stimmt der Entwurf für Windows nur zum Teil: Das Schließen der Pseudokonsole beendet schon alles, was an ihr hängt. Es überlebt nur, was sich von ihr gelöst hat. `claude` selbst überlebte nicht; der Lauf mit `claude` sagt nichts über dessen Kinder. Die PID steht unter der Beta rund 250 ms nach `spawn` fest, kurz vor der ersten Ausgabe (11 ms davor gemessen). Der Hintergrunddienst von Claude Code (`claude daemon run`) hat als Elternprozess `WmiPrvSE.exe`: `claude` startet ihn über WMI, er hängt an keinem Terminal.

Mit dem Job-Objekt (Addon, direkt über node-pty): Enkel mit `detached` nach dem Schließen weiter da, 50 ms nach `TerminateJobObject` weg. Durch den Helfer (`ptyHost`) mit echtem ConPTY unter Node (`tests/unit/main/adapters/node-pty/win32/job-object.pty.test.ts`): Nach `kill` ist das gelöste Kind spätestens 1 s nach dem Ende weg, nach `force` sofort; ohne Addon lebt es 1,5 s nach `kill` und `force` noch.

**Linux (Docker, `node:24.22.3-bookworm`, echtes node-pty, Konformitätssuite über den Adapter).** Mit dem Adapter vor terminal/25 (`b42bbdc9`): Ein Job in eigener Gruppe (`set -m`) nach `hangup`, ein Kind in der Gruppe der Shell nach `terminate` (wie `claude` hinter der Login-Shell, Shell ohne `exec`) und ein Job nach `force` bei einer Shell, die `hangup` und `terminate` ignoriert: alle drei lebten 3 s nach dem Ende noch. Die Prozesse ignorieren HUP und TERM; ein Kind ohne diese Falle bekommt beim Ende der Shell vom Kern SIGHUP, wenn es in der Vordergrundgruppe liegt. Mit dem neuen Adapter: alle drei Fälle grün, je rund 1 s.

**macOS:** nicht gemessen, kein Mac hier. Aus dem Code: Wie unter Linux erreicht `force` nur die Shell (`process.kill(pid)` in `unixTerminal.js`), Jobs in eigenen Gruppen bekommen nichts. Die Fälle `needs: processes` laufen im CI auf macOS (`npm run test:pty`, macos-15); von Hand: `terminal/57`.

## Abnahmekriterien

- [x] Die Messung steht im Ticket.
- [x] Die Entscheidung steht am PTY-Port und, wenn sie das Verhalten ändert, als ADR.
- [x] Folgetickets sind angelegt.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
- 2026-12-09: Die Research [Terminals einbetten](../research/terminal-einbettung-best-practices.md) (Abschnitt 3, Nr. 2, 3, 9, 12) beantwortet einen Teil: Mit `useConptyDll` beendet node-pty unter Windows nur die Pseudokonsole, Job-Objekte gibt es nicht; unter Unix liegen Jobs einer interaktiven Shell in eigenen Prozessgruppen. Für Shells ist entschieden: Job-Objekt je Shell, SIGHUP an die Shell und SIGKILL an die Sitzung, bis 3 s Warten beim Beenden (`shell.md`, Entscheidung 15). Die Messung für `claude` steht noch aus.
- 2026-12-10, entschieden: Zusage. Nach `force` lebt kein Prozess aus dem Terminal einer Session mehr, auf demselben Weg wie bei Shells (`shell.md`, Entscheidung 15): Unix SIGHUP an die Shell, nach 1 s SIGKILL an alle Prozesse ihrer Sitzung; Windows Job-Objekt aus dem eigenen N-API-Addon im PTY-Helfer. Die Messung, ob `claude` heute überlebt, ist der erste Schritt der Umsetzung, keine Voraussetzung der Entscheidung. Blockiert nur `terminal/43`.
- 2026-12-10, Triage: Die Zusage gilt nicht nur nach `force`, sondern nach jedem Beenden durch die App: Der Lebenszyklus schickt `force` erst 3 s nach `hangup`/`terminate` und nur, wenn das Terminal dann noch lebt; endet die Shell schon auf `hangup`, käme `force` nie an. Darum zählt die Sekunde ab dem ersten `kill` im Adapter, auch wenn das Terminal schon geendet hat; `terminal-lifecycle.ts` bleibt unverändert.
- 2026-12-10, Triage: Endet ein Terminal von selbst (`exit`), bleibt, was es gestartet hat (unter Unix kein Signal, unter Windows wird der Job ohne `KILL_ON_JOB_CLOSE` freigegeben). Gleich auf beiden Systemen; wer bewusst etwas in den Hintergrund legt und die Shell verlässt, verliert es nicht.
- 2026-12-10, Triage: Unter Unix zählt zur Sitzung, wer dasselbe steuernde Terminal hat (`ps -A -o pid= -o pgid= -o tty=`). Die Gruppen merkt sich der Adapter vor dem ersten Signal; nach dem Ende der Shell stehen sie unter Linux nicht mehr fest. Wer `setsid` aufruft, bleibt. Dass der Hintergrunddienst von Claude Code unter macOS und Linux die Sitzung verlässt, ist angenommen, nicht gemessen; `terminal/57` prüft das vor der Freigabe. Die Sitzungs-ID nicht, weil POSIX sie für `ps -o` nicht kennt. `ps` mit je einem `-o` je Spalte, weil nach POSIX der Rest nach `=` als Überschrift gilt.
- 2026-12-10, Triage: Unter Windows ist `JOB_OBJECT_LIMIT_BREAKAWAY_OK` gesetzt: Ein Programm, das ausdrücklich mit `CREATE_BREAKAWAY_FROM_JOB` startet, darf ausbrechen; ohne das Recht scheiterte sein Start mit „Zugriff verweigert“. libuv setzt das Flag auch bei `detached` nicht.
- 2026-12-10, Triage: Der Plan nennt „bis 3 s“ beim Beenden der App, `QUIT_WAIT_MS` in `compose.ts` ist 5 s (gilt seit vorher für Windows). Nicht geändert, an den Orchestrator gemeldet. Unix wartet jetzt wie Windows (`waitsForExitsOnQuit: true`); danach beendet `shutdown` jede noch lebende oder wartende Sitzung sofort hart.
- 2026-12-10, umgesetzt: ADR [0018](../../../docs/adr/0018-der-prozessbaum-eines-terminals-endet-ganz.md), Zusage am PTY-Port. Unix in `adapters/node-pty/unix.ts` und `session-groups.ts`; Windows im Helfer (`win32/host.ts`) mit dem Addon `native/job-object/` (Prebuild win32-x64, `npm run native:job-object`, im Paket unter `resources/job-object/`, `check-win-package.mjs` prüft es). Fehlt das Addon, läuft alles wie vorher und `main.log` nennt es. Tests: drei Fälle `needs: processes` in `fixtures/pty/conformance-cases.json`, `unix.test.ts`, `session-groups.test.ts`, `host.test.ts`, `job-object.test.ts`, `job-object.pty.test.ts`. Folgetickets: `terminal/57` (von Hand auf macOS und im Windows-Paket), `terminal/58` (Addon im CI bauen).
- 2026-12-10, Nachtrag für Ticket 49 (Auftrag des Orchestrators): Das Addon nennt die Prozesse eines Jobs (`processes(job)`: `JobObjectBasicProcessIdList`, je Prozess Pfad über `QueryFullProcessImageNameW` und Elternprozess über `NtQueryInformationProcess`; ohne Befehlszeile, die läse nur der fremde Prozess). Der Helfer antwortet auf `{ kind: 'processes', id, request }` mit den Nachkommen ohne den Prozess des Terminals, die flachsten zuerst (`descendants` in `win32/host.ts`), `command` ist nur der Dateiname (`node.exe`). Im Hauptprozess `WindowsPtyPort.jobProcesses(handle)` in `win32/pty.ts`, Grenze 2 s, sonst `undefined`; `PtyHandle.processes` baut Ticket 49. Gemessen mit 20 Shells (`cmd.exe` mit je `node`, einem Kind und einem gelösten Kind, 4 Prozesse je Job): eine Abfrage im Median 0,69 ms (höchstens 17 ms), alle 20 nacheinander im Median 15,6 ms (höchstens 36 ms). Eine erste Fassung mit einer Momentaufnahme aller Prozesse des Systems (`CreateToolhelp32Snapshot`) kostete 38 ms je Abfrage, 962 ms für 20; verworfen. Dabei gesehen: Startet die Shell ein Programm schon in ihren ersten rund 250 ms (etwa `cmd /k node …`), gehört es nicht zum Job (siehe ADR 0018, Ausnahmen).
- 2026-12-10, Entscheidung des Nutzers „Nur Shells hart“: Unter macOS und Linux beendet nur eine Shell alle Prozessgruppen am Terminal. Session- und Start-Terminals beenden nur ihre Nachkommen über die Elternkette, solange sie am Terminal hängen, je PID; wer sich gelöst hat oder umgehängt wurde, bleibt. So trifft das Schließen nie den Hintergrunddienst von Claude Code oder seine Sessions. Am Port als `PtySpawnRequest.tree` (`session` | `descendants`); `processes` nennt dieselbe Menge wie das Beenden. Unter Windows bleibt das Job-Objekt für beide Arten (der Dienst startet über WMI und liegt in keinem Job). Unix-Code jetzt in `process-tree.ts` (statt `session-groups.ts`); `WindowsPtyPort.jobProcesses` ist entfallen, `PtyHandle.processes` fragt dasselbe. Gemessen unter Linux (Docker, `--init`): `ps` ohne Befehlszeilen rund 7 ms, eine Shell endet rund 5 ms nach SIGHUP, ein vor dem Signal gestartetes `ps` sah das Terminal schon nicht mehr; ein Kind mit `detached: true` hat seinen Starter als Elternteil, aber kein Terminal. Konformitätssuite mit 7 neuen Fällen (`descendants`, `orphan`, `detached`, `treeSurvives`) im Docker grün. Ohne `--init` blieben getötete Prozesse als Zombies stehen und galten als lebend. ADR 0018, Nachtrag; Plan Shell, Entscheidung 15; neuer Fall von Hand in `terminal/57`.
- 2026-12-10, Übergabe in die Prüfspalte (`feature/terminal-shell`, nach dem Merge mit `origin/feature/new-areas-codebase-quality-session-templates` bis 31e2ce0b): `npm run check` grün (574 Testdateien, 6616 Tests bestanden, 29 übersprungen; Lint 0 Fehler; Budget und fallow ohne Befund, Deckel 34 von 39). `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen sperrenden Befund (drei geerbte Befunde wurden schlechter, nur Warnung: `tests/pty/programs.ts` `printed`, `SessionPicker.vue` `<template>`, `SessionTree.vue` `startsOf`). E2E fake: 165 Fälle bestanden, 0 übersprungen (`npm run build:e2e`, `node tests/e2e/run.mjs --stage=fake`; im ersten vollen Lauf scheiterte einmal `06-rueckfragen` „erklärt jede Berechtigung …“ beim Warten auf das neue Fenster, allein 4 von 4 grün, im zweiten vollen Lauf grün). Manuelle Prüfungen: `terminal/57`; Bau des Addons im CI: `terminal/58`.
  Alle Kriterien erfüllt. macOS ist nicht gemessen; das prüfen die CI (`test:pty` auf macos-15) und von Hand `terminal/57`, den Bau des Addons im CI `terminal/58`.
- 2026-12-10, nach dem Merge bis f800dc9a (Prozessbaum bei `force`/`shutdown` je `tree`, terminal/54 eingearbeitet): `npm run check` grün (585 Testdateien, 6724 Tests bestanden, 29 übersprungen; Deckel 33 von 37 und 27 von 27), `quality:change` ohne neuen sperrenden Befund, E2E fake 167 bestanden, 0 übersprungen; `test:pty` im Docker (Linux): Konformität 51 von 51.
