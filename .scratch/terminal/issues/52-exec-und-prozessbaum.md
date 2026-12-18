---
stage: verify
---
# 52: `claude` ersetzt die Login-Shell (`exec`); Zusage zum Prozessbaum im Port

**What to build:** `claude` ersetzt die Login-Shell (`exec`); Zusage zum Prozessbaum im Port.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 5.6, Größe S, Modell `opus`. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Entwurf

Bezug: Ausblick 5.2; Review 5.5; terminal/25. **Entschieden am 10. Dezember 2026:** 5.6 liefert `exec` und die Messung mit `test:pty`; die Zusage im Port legt der Mensch danach fest, ohne dass die Welle dafür anhält. **Was:** Die Zeile für die Login-Shell in `adapters/platform/unix.ts` (heute `claudeCommand` ohne `exec`) startet `claude` mit `exec`; damit trifft das harte Beenden `claude`. Die Zusage zum Prozessbaum (oder ihr Fehlen) steht im Port, mit Fall in der Konformität; unter Unix wartet das Beenden auf die Enden. Hängt für die Zusage an der Entscheidung zu `terminal/25` (Frage im Zuschnitt).

## Abnahmekriterien

- [x] ~~Ein Fall in `fixtures/platform/`; `test:pty` zeigt, dass nach `force` kein Kindprozess bleibt.~~ Entfällt hier, weiter in terminal/54 (Entscheidung vom 10.12.)
- [x] ~~Die Zusage zum Prozessbaum steht im Port (bleibt offen bis zur Entscheidung zu `terminal/25`).~~ Entfällt hier, weiter in terminal/54 (Entscheidung vom 10.12.)

## Comments

- 2026-12-10, angelegt aus dem Plan Politur, Welle 5.
- 2026-12-10, Umsetzung (Paket 5.6, Branch `pol/terminal-52`):
  - **Änderung.** `claudeTerminal` in `src/main/adapters/platform/unix.ts` startet über die Login-Shell jetzt mit der Zeile `alias claude … || typeset -f claude … || exec claude '…' || exit`, danach `claude '…'`. Ist `claude` ein Programm, ersetzt es die Shell mit `exec`. Ein Alias oder eine Funktion kennt `exec` nicht (es sucht nur im PATH und meldet sonst „nicht gefunden“). Dann läuft die zweite Zeile wie bisher. `alias` und `typeset -f` verstehen bash und zsh gleich; fish fragt die App nie (`linux.ts`). Scheitert `exec`, endet die Shell mit 127, statt `claude` ein zweites Mal zu suchen. `runClaude` über die Shell bleibt unverändert (Unter-Shell mit Marken, beim Zeitlimit SIGKILL an die Prozessgruppe). Der direkte Start ohne Shell (aufgelöstes Programm) war schon vorher `claude` selbst. Eine erste Fassung mit `if … then claude; else exec claude; fi` habe ich verworfen: Im `if` ersetzt sich bash 5.2 beim Alias nicht mehr selbst, die Messung zeigte dann `claude` als Überlebenden.
  - **Fall in `fixtures/platform/`:** neu `process-tree.json` (10 Fälle: bash und zsh, `claude` als Programm, Alias oder Funktion, SIGHUP normal oder ignoriert, EXIT-Trap in der Startdatei; Argumente `attach`, `a b`, `it's`, `` $HOME `x` ``). Gemessen von `tests/unit/main/adapters/platform/process-tree.unix.pty.test.ts` mit echter Login-Shell (`-l -i -c`) in echtem node-pty. `claude` ist dort ein Ersatz-Programm unter einem Pfad mit Leerzeichen, das ein Kind startet. In `unix-launch.json` stehen die drei Startzeilen über die Shell neu, ein Fallname nennt `exec`.
  - **Messung** (bash 5.2.21, Linux, `npm run test:pty`). „ersetzt“: Der Elternprozess von `claude` ist die App. „bleibt“: lebt 300 ms nach dem Ende noch.

    | Fall | vorher (ohne `exec`) | nachher |
    |---|---|---|
    | Programm | ersetzt, nichts bleibt | ersetzt, nichts bleibt |
    | Programm, SIGHUP ignoriert | ersetzt, Kind bleibt | ersetzt, Kind bleibt |
    | Alias | ersetzt, nichts bleibt | ersetzt, nichts bleibt |
    | Alias, SIGHUP ignoriert | ersetzt, Kind bleibt | ersetzt, Kind bleibt |
    | Funktion | nicht ersetzt, nichts bleibt | nicht ersetzt, nichts bleibt |
    | Funktion, SIGHUP ignoriert | nicht ersetzt, `claude` und Kind bleiben | gleich |
    | Programm, SIGHUP ignoriert, `trap … EXIT` in der Startdatei | **nicht ersetzt, `claude` und Kind bleiben** | **ersetzt, Kind bleibt** |

    Befund: bash 5.2 ersetzt sich beim letzten Befehl von `-c` schon von selbst durch `claude`, auch mit `-i` in einer PTY. Die Vermutung aus terminal/25, `claude` überlebe heute, trifft für bash 5.2 nur zu, wenn diese Optimierung ausfällt (etwa mit einer EXIT-Trap in der Startdatei) oder `claude` eine Funktion ist, und auch dann nur, wenn `claude` SIGHUP ignoriert. Mit `exec` hängt das nicht mehr an der Version der Shell. Ohne Ignorieren beendet schon das SIGHUP des Kernels an die Vordergrundgruppe alles (Sitzungsführer stirbt).
  - **Kriterium 1** („nach `force` bleibt kein Kindprozess“): teilweise. Belegt: `claude` selbst bleibt nach `force` nie, außer als Funktion mit ignoriertem SIGHUP. Ein Kind, das SIGHUP ignoriert, bleibt aber in jedem Fall. Das schließt `exec` nicht; dafür braucht es das Beenden der ganzen Sitzung (terminal/25: SIGKILL an alle Prozesse der Sitzung). Die Fälle mit `remains: ["child"]` halten diese Lücke als Erwartung fest, wie bei terminal/32.
  - **Kriterium 2** (Zusage im Port): nicht umgesetzt, wie vorgegeben. Die Messung lässt keine volle Zusage zu, denn Kinder, die SIGHUP ignorieren, überleben. Vorschlag für den Menschen, passend zur Entscheidung in terminal/25 (2026-12-10):
    - In `PtyHandle.kill` (`src/main/ports/pty.ts`): „`force`: Danach lebt kein Prozess aus dem Terminal mehr, auch kein Kind und kein Hintergrund-Job. Unix: SIGHUP an den Prozess, nach 1 s SIGKILL an alle Prozesse seiner Sitzung (node-pty startet jedes Terminal mit `setsid`); Windows: Job-Objekt im PTY-Helfer.“ Dazu `waitsForExitsOnQuit: true` unter Unix (bis 3 s, wie `shell.md`, Entscheidung 15).
    - Konformitätsfall in `fixtures/pty/conformance-cases.json`: ein Programm `tree` startet ein Kind, das SIGHUP und SIGTERM ignoriert, und meldet beide PIDs; nach `force` lebt keine. Heute würde der Fall unter Unix scheitern, also erst mit der Umsetzung (terminal/43 oder ein eigenes Ticket) aufnehmen.
    - Solange das fehlt, eine ausdrückliche Nicht-Zusage am Port: „`force` trifft nur den Prozess des Terminals. Unter Unix ist das `claude` selbst, außer `claude` ist eine Shell-Funktion. Ein Kind, das SIGHUP ignoriert, überlebt (`fixtures/platform/process-tree.json`).“
  - **Geprüft:** `npm run test:pty` (3 Dateien, 35 bestanden, 4 übersprungen; davon 3 Fälle zsh), `npm run check:fast` (45 Dateien, 627 bestanden), `npx vitest run --project node tests/unit/main/adapters/platform` (108 bestanden), `npm run typecheck`, oxlint und ESLint auf den geänderten Dateien ohne Warnung (max-lines: 0 vorher, 0 nachher; `unix.ts` 302 Zeilen, Test 163), `npm run quality:change -- --base feature/fundament` ohne Befund. `npm run check` nicht gelaufen (Regel der Welle).
  - **Nicht geprüft:** zsh (macOS-Standard) und fish sind auf dem Rechner nicht installiert. Die drei zsh-Fälle werden übersprungen; ihre Erwartungen sind ungemessen, besonders ob zsh sich beim Alias selbst ersetzt. Nicht geprüft sind auch macOS, das echte `claude` (ob es SIGHUP ignoriert oder Kinder hinterlässt) und die echte App von Hand.
- 2026-12-10, Koordinator, Abschluss Welle 5: Kriterium 1 nur teilweise: Ein Kind, das SIGHUP ignoriert, bleibt nach `force` (Fixture `remains: ["child"]`); zsh ungemessen. Kriterium 2 bleibt laut Plan offen bis terminal/25. Spalte bleibt.
- 2026-12-10, Koordinator: zsh in der CI unter macOS gemessen (Lauf 48522096415): Programm und Funktion wie erwartet; beim Alias ersetzt zsh sich selbst wie bash (`replacesShell: true`), die Fixture ist nachgeführt.
- 2026-12-10, Entscheidung im Gespräch nach Welle 5: Minimap beendet mit `force` die ganze Sitzung des Terminals (Unix: SIGHUP an die Prozessgruppe bzw. Sitzung, nach 1 s SIGKILL; Windows: Job-Objekt im PTY-Helfer); erst damit gilt die Zusage im Port. Das baut [terminal/54](54-force-beendet-ganze-sitzung.md) (Plan Politur, Paket 6.1). Kriterien 1 und 2 sind hier gestrichen; `exec` und die Messung aus diesem Ticket bleiben. In die Prüfspalte.
- 2026-12-10, Politur der Shell: Kriterium 2 („Zusage zum Prozessbaum im Port“) ist mit terminal/25 erfüllt: `PtyHandle.kill` in `src/main/ports/pty.ts` sagt nach ADR 0018 zu, dass spätestens 1 s nach dem ersten `kill` der App, nach `force` sofort, kein Prozess mehr lebt, den das Terminal gestartet hat (Ausnahmen: eigene Sitzung mit `setsid`, `CREATE_BREAKAWAY_FROM_JOB`, Kinder aus den ersten Millisekunden). Nicht abgehakt; das tut die Prüfung. Die Werte `remains` in `fixtures/platform/process-tree.json` sind vermutlich überholt: Der Test `process-tree.unix.pty.test.ts` beendet über `unixPty`, dessen `force` seit terminal/25 die ganze Sitzung trifft. Die Fälle mit `remains: ["child"]` (SIGHUP ignoriert) erwarten daher wohl `[]`, die Funktion mit ignoriertem SIGHUP vermutlich auch. Unter Windows läuft `test:pty` diese Fälle nicht; ungemessen, erst mit `npm run test:pty` unter Linux oder macOS nachführen.
- 2026-12-10, Politur der Shell, nach dem Merge mit terminal/25 „Nur Shells hart“: Der Test `process-tree.unix.pty.test.ts` startet jetzt mit `tree: 'descendants'`. Sein `force` trifft also nicht die ganze Sitzung, sondern die Nachkommen über die Elternkette, die noch am Terminal hängen. Die Vermutung im Eintrag davor (`remains: ["child"]` würde `[]`) gilt damit nur, wenn das Kind dabei noch am Terminal hängt; ungemessen wie zuvor.
