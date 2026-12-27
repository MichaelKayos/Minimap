---
stage: verify
---
# 21: PTY-Port und Unix-Adapter

**Früher:** `technik/53`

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
- Ticket 40 (Besitz nach `page.id`) ändert später dieselben Dateien.

## Abnahmekriterien

- [x] `terminals.test.ts` und `start-terminal.test.ts` nutzen einen `FakePty`, der `PtyHandle` erfüllt.
- [x] Neuer Test für die Abbildung der drei Kill-Arten im Unix-Adapter und im Übergangsadapter, samt Idempotenz und „force erst nach started“.
- [x] `terminals.ts` und `start-terminal.ts` importieren node-pty nicht mehr, auch nicht als Typ.
- [x] `canSignalTerminalProcess` existiert nicht mehr.
- [x] E2E-Fälle mit Terminals (Anhängen, Trennen, Stoppen, Beenden) laufen unter Linux unverändert.
- [x] `npm run check` grün.

## Comments

- Umsetzung (8. Dezember 2026): Port `src/main/ports/pty.ts` mit der Signatur aus dem Review. Gemeinsamer Teil beider Adapter in `src/main/adapters/node-pty/handle.ts` (Zuhörer, „je Art einmal“, „force erst nach started“, nach dem Ende kein `write`/`resize`/`kill`, Exit genau einmal mit `beforeOutput` und `killed`). Unix-Adapter `adapters/node-pty/unix.ts`, Übergangsadapter für Windows `adapters/node-pty/win32-transition.ts` (in `adapters/`, weil er `spawnWindowsPty` als Abhängigkeit bekommt statt es zu importieren; `compose.ts` reicht es hinein). `FakePty`/`fakePtyPort` in `tests/fakes/pty.ts`. `npm run check` grün (372 Testdateien).
- Offen: „E2E-Fälle mit Terminals laufen unter Linux unverändert“. E2E läuft beim Koordinator (vor allem `tests/e2e/real/start.e2e.mjs`, echtes node-pty mit falschem claude, und die Terminal-Fälle der normalen Stufe: Anhängen, Trennen, Stoppen, Beenden).
- Abweichungen und Grenzen:
  - Neue kleine Datei `src/main/terminal-pty.ts` (+ Test): `exitCodeOfPty(exit)` (exited wie bisher `exitCodeOf`, `host-lost` → `CONNECTION_LOST_EXIT_CODE`, `open-failed`/`start-timeout` → 1) und `ptyEnvironment(env)` (lässt `undefined`-Werte weg, weil der Port `Record<string, string>` verlangt; `process.env` hat keine solchen, praktisch also gleich).
  - `app/pty-spawner.ts`: `ptySpawnerFor` heißt jetzt `ptyPortFor(id, { windows, unix })` und gibt immer einen Port zurück. Die Routen bekommen `pty: PtyPort` statt `spawnPty?: TerminalSpawner`. Ticket 35 nennt noch `ptySpawnerFor`.
  - `windows-pty.ts`: nur zwei kleine Änderungen, damit der Übergangsadapter `started: Promise<boolean>` hat: `ready` erfüllt sich mit `true` (Terminal steht) oder `false` (vorher geendet/Start gescheitert); der Typ `TerminalSpawner` heißt dort jetzt `HelperSpawner` (aus dem Übergangsadapter). `terminal-timings.ts`: Parameter `Promise<unknown>` statt `Promise<void>`.
  - `startPtyHelper`/`stopPtyHelper`/`usesHelper` in `compose.ts` bleiben wie sie sind; `warmUp`/`shutdown`/`waitsForExitsOnQuit` sind im Übergangsadapter umgesetzt, aber erst Ticket 35 (und 72) verwenden sie.
  - Windows: Fehlertexte bleiben Daten im Strom; `open-failed` und `start-timeout` liefert der Übergangsadapter noch nicht (die Zeitüberschreitung kommt als `exited` mit Code 1, wie bisher), nur −1000 wird `host-lost`. `beforeOutput` zählt dort die eingeschobenen Texte als Ausgabe. Das ist Ticket 69.
  - Verhaltensänderung (vom Entwurf so gewollt, „der erste Aufruf je Art gilt“): Unter Windows schickte ein zweites Beenden des Start-Terminals (etwa Abbruch und danach Ende des Fensterbereichs) bisher das zweite `kill()`, also `force`. Jetzt bleibt es bei einem `terminate`. Unter Unix fällt ein doppeltes SIGTERM weg.
  - `resize` und `kill` werfen nicht mehr; der Adapter protokolliert Fehler mit „Größe des Terminals ändern“ bzw. „Terminal beenden“ statt der bisherigen Texte je Aufrufer („attach beenden“, „Start-Terminal beenden“, „Größe des Start-Terminals ändern“). Nach dem Ende ruft der Adapter node-pty gar nicht mehr; der bisherige Protokolleintrag für ein `resize` auf ein beendetes Terminal entfällt.
  - Unter Unix kommt SIGKILL jetzt eine Mikroaufgabe später (nach `started`), die 3-s-Frist in `terminals.ts` zählt ebenfalls ab `started` (unter Unix sofort erfüllt). Ausgabe, die node-pty nach dem Exit noch meldete, geht nicht mehr weiter (Zusage „Exit nach der letzten Ausgabe“); node-pty wartet unter Unix ohnehin auf das Schließen der Leitung.
  - `spawn` darf wie node-pty sofort werfen (dokumentiert am Port); daraus wird kein `open-failed`, damit sich das Verhalten nicht ändert.
  - Windows nicht ausgeführt: Der Übergangsadapter ist nur gegen einen falschen Helfer getestet (`win32-transition.test.ts`); die 36 Fälle von `windows-pty`/`windows-pty-host` laufen unverändert grün.

Koordinator, 8. Dezember 2026: Nach dem Zusammenführen mit 51, 52 und 73 `npm run check` grün und `npm run test:e2e` unter Linux grün (fake 98, real 3, sprache 1, englisch 1). Windows bleibt für 69 und 91.
