# 53: PTY-Port und Unix-Adapter

**What to build:** Ein Port `src/main/ports/pty.ts` ohne node-pty und ohne Electron, dazu ein Unix-Adapter über node-pty. `terminals.ts` und `start-terminal.ts` arbeiten nur noch mit `PtyHandle` und importieren node-pty nicht mehr. Windows hängt vorerst über einen Übergangsadapter um `spawnWindowsPty` am selben Port.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt C1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Signatur wie im Review, Abschnitt C: `PtySpawnRequest`, `PtyExit` (`exited` mit `beforeOutput` und `killed`, `open-failed`, `start-timeout`, `host-lost`), `PtyHandle` (`started: Promise<boolean>`, `write`, `resize`, `kill('hangup' | 'terminate' | 'force')`, `onData`, `onExit`), `PtyPort` (`spawn`, `warmUp`, `waitsForExitsOnQuit`, `shutdown`).
- Unix-Adapter `src/main/adapters/node-pty/unix.ts`: hangup = SIGHUP, terminate = SIGTERM, force = SIGKILL. `kill` ist je Art idempotent, `force` wartet auf `started`.
- `canSignalTerminalProcess` verschwindet aus `ports/host-platform.ts` und aus beiden Aufrufern; die Entscheidung liegt im Adapter.
- Die Eskalation „nach 3 s force“ bleibt in `terminals.ts`.
- Der Übergangsadapter für Windows bildet hangup und terminate auf das erste `kill()` ab und force auf das zweite; der Schutz „nur einmal töten“ (node-pty #983) bleibt.
- Verhalten unverändert, auf allen Systemen.

## Dateien

- `src/main/terminals.ts`, `src/main/start-terminal.ts` (+ Tests)
- `src/main/app/pty-spawner.ts`, `src/main/app/compose.ts`
- `src/main/ipc/routes/terminal.ts`, `src/main/ipc/routes/new-session.ts`
- `src/main/ports/host-platform.ts`, `src/main/adapters/platform/unix.ts`, `win32.ts`
- `tests/fakes/platform.ts`

## Risiken

- Windows lässt sich auf der Linux-Maschine nicht ausführen: den Übergangsadapter mit einem Unit-Test gegen einen falschen Helfer abdecken.
- Ticket 74 (Besitz nach `page.id`) ändert später dieselben Dateien.

## Abnahmekriterien

- [ ] `terminals.test.ts` und `start-terminal.test.ts` nutzen einen `FakePty`, der `PtyHandle` erfüllt.
- [ ] Neuer Test für die Abbildung der drei Kill-Arten im Unix-Adapter und im Übergangsadapter, samt Idempotenz und „force erst nach started“.
- [ ] `terminals.ts` und `start-terminal.ts` importieren node-pty nicht mehr, auch nicht als Typ.
- [ ] `canSignalTerminalProcess` existiert nicht mehr.
- [ ] E2E-Fälle mit Terminals (Anhängen, Trennen, Stoppen, Beenden) laufen unter Linux unverändert.
- [ ] `npm run check` grün.

## Comments
