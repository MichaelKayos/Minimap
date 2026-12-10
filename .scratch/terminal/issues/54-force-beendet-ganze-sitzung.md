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
