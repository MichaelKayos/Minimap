# 54: `force` beendet die ganze Sitzung des Terminals

**What to build:** Das harte Beenden (`force`) eines Terminals beendet jeden Prozess seiner Sitzung, auch ein Kind, das SIGHUP ignoriert; der Port sagt das zu.

**Type:** task

**Blocked by:** –

**Status:** ready-for-agent

Plan: [Politur](../../technik/specs/politur.md), Paket 6.1, Größe M, Modell `opus`.

## Entwurf

Bezug: Entscheidung 2 im Gespräch nach Welle 5 (Prozessbaum: ganze Sitzung beenden); Vorschlag in [terminal/52](52-exec-und-prozessbaum.md) (Comments) und [terminal/25](25-entscheidung-prozessbaum-beenden.md).

**Heute:** Der Kommentar an `PtyHandle.kill` (`src/main/ports/pty.ts:35-40`) sagt nur „force beendet ihn hart“. Unter Unix schickt `src/main/adapters/node-pty/unix.ts` für `force` SIGKILL an den einen Prozess (`UNIX_SIGNALS` Z. 19-23, `pty.kill` Z. 66) und meldet `waitsForExitsOnQuit: false` (Z. 85). Unter Windows ruft der PTY-Helfer für `force` `killProcess(pid)` (`win32/host.ts:173`, umgesetzt in `win32/process.ts:45` als `process.kill(pid)`); das trifft nur den Prozess selbst. `fixtures/platform/process-tree.json` hält die Lücke als Erwartung fest: dreimal `remains: ["child"]`, einmal (Funktion, SIGHUP ignoriert) `["claude", "child"]`.

**Was:**
- Unix: `force` schickt SIGHUP an die Prozessgruppe bzw. die Sitzung des Terminals (node-pty startet jedes Terminal mit `setsid`), nach 1 s SIGKILL an alle Prozesse der Sitzung.
- Windows: ein Job-Objekt im PTY-Helfer (`src/main/adapters/node-pty/win32/host.ts`, `process.ts`); `force` beendet den Job und damit jeden Prozess darin.
- Port: `PtyHandle.kill` sagt zu, dass nach `force` kein Prozess aus dem Terminal mehr lebt, auch kein Kind und kein Hintergrund-Job.
- Konformität: neuer Fall `tree` in `fixtures/pty/conformance-cases.json`: Ein Programm startet ein Kind, das SIGHUP und SIGTERM ignoriert, und meldet beide PIDs; nach `force` lebt keine.
- `fixtures/platform/process-tree.json` erwartet danach in jedem Fall `remains: []`, auch für das Kind, das SIGHUP ignoriert.
- Unix: `waitsForExitsOnQuit: true`; das Beenden der App wartet auf die Enden, höchstens 3 s. Heute gilt eine Frist für alle Systeme (`QUIT_WAIT_MS = 5_000`, `src/main/app/compose.ts:101`, angewandt in `src/main/app/quit-drain.ts`); wie Unix auf 3 s kommt, ohne Windows zu ändern, legt das Paket fest und nennt es im Ticket.
- Windows und macOS sind nur über die CI belegbar.

## Abnahmekriterien

- [ ] Der Fall `tree` in `fixtures/pty/conformance-cases.json` besteht mit dem echten Adapter unter Linux (`npm run test:pty`) und in der CI unter Windows und macOS.
- [ ] `fixtures/platform/process-tree.json` erwartet in jedem Fall `remains: []`; `npm run test:pty` ist grün.
- [ ] Der Kommentar an `PtyHandle.kill` enthält die Zusage; unter Unix ist `waitsForExitsOnQuit` `true`, und ein Test zeigt, dass das Beenden höchstens 3 s wartet.

## Comments

- 2026-12-10, angelegt aus dem Gespräch nach Welle 5 (Plan Politur, Welle 6).
- 2026-12-10, Zwischenstand (Paket 6.1, Branch `pol/terminal-54`, nicht committet): Unix ist umgesetzt, Windows nicht. Ich halte an, weil der Plan für Windows eine Entscheidung offen lässt (siehe unten).
  - **Vorab geprüft:** node-pty macht `setsid` (Linux `forkpty` in `src/unix/pty.cc:465`, macOS `POSIX_SPAWN_SETSID` in `pty.cc:788`). Die Gruppe und die Sitzung des Terminals tragen also seine PID.
  - **Unix:** In `src/main/adapters/node-pty/session.ts` steht `endSession`. Es liest zuerst die Prozessliste (`ps -A -o pid=,ppid=,pgid=,sess=`, mit Frist 1 s; scheitert `ps`, ist sie leer und der Fehler steht im Protokoll). Danach gehen SIGKILL an den Prozess des Terminals und SIGHUP an jede Gruppe der Sitzung (die des Terminals und die der Hintergrund-Jobs). Nach 1 s geht SIGKILL an jeden Prozess, der dann noch dazugehört. Dazu gehören: gleiche Sitzung, Gruppe des Terminals oder eines vorher gesehenen Prozesses, ein vorher gesehener Prozess selbst und jeder Nachfahre. Die Nachfahren zählen, weil macOS die Sitzung in `ps` als 0 meldet. Ausgenommen sind die App selbst, PID 1 sowie die Gruppen 0 und 1. `unix.ts` ruft das für `force` auf. Der letzte Schritt läuft auch nach dem Ende des Terminals weiter. `waitsForExitsOnQuit` ist jetzt `true`.
  - **Abweichung vom Wortlaut des Plans:** Das Terminal selbst bekommt SIGKILL sofort, nicht erst nach SIGHUP und 1 s. Der Grund: Der Lebenszyklus gibt 1 s nach `force` auf (`GIVE_UP_AFTER_MS` in `terminal-lifecycle.ts`). Käme das Ende erst nach 1 s, meldete `closeTerminal` fast immer `busy`. `force` kommt im Lebenszyklus immer erst 3 s nach `hangup`, das Terminal hatte also schon seine Bitte. Die Prozesse seiner Sitzung bekommen SIGHUP und 1 s Zeit wie geplant.
  - **Beenden der App:** `quitWaitMs(platform)` in `src/main/app/quit-drain.ts` gibt für Windows 5 s zurück (unverändert), für macOS und Linux 3 s. Gesetzt wird es in `compose.ts` statt `QUIT_WAIT_MS`. Die Frist hängt am System und nicht am Port, damit der Port seine Form behält (`waitsForExitsOnQuit` bleibt ein boolescher Wert, wie es das Kriterium verlangt) und Windows unberührt bleibt. Test: `quit-drain.test.ts`, „unter macOS und Linux wartet das Beenden höchstens 3 s …“ (mit echtem `unixPty`, bei 2.999 ms noch nicht fertig, bei 3.000 ms fertig).
  - **Port:** Die Zusage steht an `PtyHandle.kill`, Windows dort schon als „Job-Objekt im PTY-Helfer“.
  - **Konformität:** Neu sind der Fall `tree`, das Programm `tree` (`tests/pty/programs.ts`), die Erwartung `survivors: 'none'` und `alive(pid)` je Treiber. Fake, Unix-Schleife (mit nachgebildeter Prozessliste) und echtes node-pty bestehen den Fall. **Die Windows-Schleife scheitert** (`conformance.win32.test.ts`): Das Kind lebt, solange es kein Job-Objekt gibt. Gegen echtes ConPTY läuft die Suite ohnehin nicht (übersprungen bis technik/91), Kriterium 1 „in der CI unter Windows“ ist so nicht belegbar.
  - **`process-tree.json`:** In allen 10 Fällen gilt jetzt `remains: []`. Gemessen wird 1,5 s nach dem Ende statt 300 ms.
  - **Geprüft:** `npm run test:pty` (3 Dateien, 36 bestanden, 4 übersprungen: drei zsh-Fälle, ConPTY), danach kein `sleep 300` übrig. `npx vitest run --project node tests/unit/main/adapters/node-pty tests/unit/main/app/quit-drain.test.ts tests/unit/main/app/quit-flow.test.ts`: 194 bestanden, 1 gescheitert (Windows-Schleife, Fall `tree`, wie erwartet). `npm run typecheck` ist sauber, oxlint und ESLint auf den geänderten Dateien melden nichts (max-lines: 0 vorher, 0 nachher; `unix.ts` 118, `session.ts` 130, `compose.ts` 396, `unix.test.ts` 342 Zeilen).
  - **Nicht geprüft:** macOS (`ps -o sess` meldet dort vermutlich 0; das deckt der Weg über Gruppe und Nachfahren ab, ungemessen), zsh, `quality:change`, `check:fast`.
  - **Offen, Entscheidung nötig (Windows):** terminal/25 und terminal/43 sagen „Job-Objekt aus einem eigenen kleinen N-API-Addon im PTY-Helfer (Prebuild nur für win-x64), kein Patch an node-pty“. Der Plan legt nicht fest, wie das Addon gebaut und ausgeliefert wird: Werkzeug (node-gyp oder anderes, neue devDependency, die `node_modules` ändert, laut Plan „läuft allein“), Herkunft des Prebuilds (eingecheckt oder aus der CI), Packen (`asarUnpack`). Offen ist auch der Wettlauf: Der Prozess kommt erst nach `spawn` ins Job-Objekt (unter der Beta ist die PID bis zum Start 0), ein früh gestartetes Kind entgeht ihm. Ohne Addon gäbe es nur `taskkill /T /F`, das nach Elternprozessen beendet und Waisen nicht trifft, also kein Job-Objekt.
- 2026-12-10, Entscheidung Koordinator:
  1. Windows kommt in ein eigenes Ticket, [terminal/55](55-job-objekt-unter-windows.md) (`needs-info`). Bau und Auslieferung des Addons sowie den Wettlauf beim Start entscheidet der Mensch, `taskkill /T /F` ist dort als Alternative genannt. Der Port sagt für Windows ehrlich nichts zu (offen bis terminal/55). Der Fall `tree` ist für den Windows-Adapter eine bekannte Lücke (`knownGap.win32` in `fixtures/pty/conformance-cases.json`, nach dem Muster `knownGap` aus `fixtures/session-access/cases.json`). Die Suite führt ihn dort mit `it.fails` aus, er muss also scheitern, bis terminal/55 die Lücke schließt.
  2. Bestätigt ist die Abweichung vom Wortlaut des Plans: SIGKILL sofort an den Prozess des Terminals, weil `force` erst 3 s nach `hangup` kommt und der Lebenszyklus 1 s danach aufgibt (`GIVE_UP_AFTER_MS`). Die übrigen Prozesse der Sitzung bekommen SIGHUP und 1 s Zeit.
  3. Das Restrisiko der PID-Wiedervergabe (das späte SIGKILL trifft einen fremden Prozess, wenn eine gesehene PID binnen 1 s neu vergeben wird) ist in Kauf genommen und an `endSession` in `session.ts` vermerkt.
  4. Unix und die benannte Lücke für Windows gehen in einen Commit. Kriterium 1 gilt für Unix, den Teil für Windows streicht der Koordinator beim Abschluss der Welle mit Verweis auf terminal/55.
- 2026-12-10, Prüfung vor dem Commit: `npm run check:fast` grün (8 Testdateien, 159 bestanden, 1 erwartet gescheitert: `tree` in der Windows-Schleife als bekannte Lücke). `npm run quality:change -- --base feature/fundament` meldet keinen Befund (ein unbenutzter Export `SESSION_KILL_AFTER_MS` ist entfernt; CRAP nur geschätzt, da ohne Coverage). `npm run test:pty`: 36 bestanden, 4 übersprungen, danach kein `sleep 300` übrig. Die Warnungen zu `max-lines` sind 0 vorher und 0 nachher. `npm run check` lief nicht (Regel der Welle). Stand der Kriterien: 1 erfüllt unter Linux, macOS nur über die CI belegbar, Windows bei terminal/55. 2 erfüllt unter Linux mit bash, zsh ungemessen. 3 erfüllt (Zusage für macOS und Linux, Windows ausdrücklich ohne Zusage).
- 2026-12-10, Befund aus dem Review nach Welle 6 (Branch `pol/review-6`): Beim Beenden der App laufen `FORCE_AFTER_MS` (3 s, `terminal-lifecycle.ts`) und `quitWaitMs` (3 s unter Unix, `quit-drain.ts`) beide ab dem Trennen (`terminals.detach`). Geprüft in `quit-drain.ts`, `compose.ts`, `node-pty/session.ts` und `node-pty/unix.ts`: Der Befund stimmt. Läuft die Frist ab, geht der Abbau weiter zu `pty.shutdown()`, und die App endet. `endSession` liest zu diesem Zeitpunkt womöglich noch die Prozessliste (`ps`), das SIGKILL 1 s nach `force` erreicht die App sicher nicht mehr. `shutdown()` schickt unter Unix nur `hangup` (schon geschickt, also ohne Wirkung) und meldet `host-lost`, beendet die Sitzung also nicht hart. Ohne neue Wartezeit ließe es sich nur lösen, wenn `shutdown()` die Sitzung synchron hart beendet (etwa SIGKILL an die Gruppe des Terminals ohne Prozessliste). Das ist neues Verhalten, das der Plan nicht festlegt. Darum ist nichts umgesetzt, `quitWaitMs` bleibt bei 3 s. Die Grenze steht jetzt am Port (`PtyHandle.kill` und `PtyPort.shutdown` in `src/main/ports/pty.ts`): Ein Prozess, der SIGHUP ignoriert, kann das Beenden der App überleben. Zu entscheiden: `shutdown()` hart machen oder die Frist unter Unix verlängern.
