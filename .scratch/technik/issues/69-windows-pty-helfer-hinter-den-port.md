# 69: Windows-PTY-Helfer hinter den Port

**What to build:** Die fünf `windows-pty*`-Dateien ziehen nach `src/main/adapters/node-pty/win32/` und erfüllen `PtyPort` direkt. Fehler beim Start werden Fakten im `PtyExit` statt übersetzter Text im Datenstrom; die Texte baut eine reine Funktion `terminalNotice(exit)` in `src/shared`.

**Type:** task

**Blocked by:** 53

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt C1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Erster Commit: nur verschieben (`windows-pty.ts`, `-host.ts`, `-process.ts`, `-da1.ts`, `-conpty.ts` mit Tests), keine inhaltliche Änderung.
- Zweiter Commit: Die als Daten eingeschobenen Texte (`windows-pty.ts:28,77,90,157`: Start fehlgeschlagen, Öffnen fehlgeschlagen, Zeitüberschreitung, Verbindung verloren) werden `PtyExit`-Varianten. `src/shared/terminal-notice.ts` liefert `terminalNotice(exit): string | undefined`; `terminals.ts` und `start-terminal.ts` rufen es. Die Texte bleiben wortgleich.
- `warmUp`, `shutdown` und `waitsForExitsOnQuit` ersetzen `startPtyHelper`, `stopPtyHelper`, `usesHelper` und `ptySpawnerFor`. Der Übergangsadapter aus Ticket 53 entfällt.
- Diagnose des Helfers (hello, fehlendes ConPTY, verschluckte Zeilen, stderr, fatal) geht über `ports/logger.ts` (um `info` erweitern), nicht über den Port.
- Der Sondercode −1000 (`CONNECTION_LOST_EXIT_CODE`) bleibt im Ereignis an die Oberfläche, bis diese `PtyExit` kennt.

## Dateien

- die fünf `windows-pty*`-Dateien und ihre Tests
- `src/main/app/quit-drain.ts`, `src/main/app/compose.ts`, `src/main/app/pty-spawner.ts`
- `src/main/logger.ts`, `src/main/ports/logger.ts`
- `src/shared/terminal.ts`, neu `src/shared/terminal-notice.ts`
- `eslint.config.js`, `tests/lint/grenzen.test.ts`
- `electron.vite.config.ts` und die E2E-Konfigurationen, falls der Einstieg des Helfers dort steht

## Risiken

- **Nur unter Windows prüfbar:** Neustart des Helfers, die 30-s-Grenze, der Text bei verlorener Verbindung, die Auflösung von `?modulePath` im Paket. Auf der Linux-Maschine decken das nur die vorhandenen Tests gegen Fakes (`windows-pty.test.ts` 16 Fälle, `windows-pty-host.test.ts` 20 Fälle). Abnahme unter Windows in Ticket 91.
- Die Lint-Grenze „Adapter importieren nur Ports und shared“: Die Dateien importieren heute `./logger`, `./terminals` und den Textkatalog.

## Abnahmekriterien

- [ ] ESLint: node-pty ist nur unter `src/main/adapters/node-pty/**` importierbar, mit Test in `tests/lint/grenzen.test.ts`.
- [ ] `utilityProcess` wird nur im Adapter importiert.
- [ ] `terminalNotice` hat Unit-Tests für alle vier Exits; die Texte sind dieselben wie vorher, in beiden Sprachen.
- [ ] `quit-drain.test.ts` läuft gegen einen falschen Port.
- [ ] Die 36 vorhandenen Fälle zu `windows-pty` und `windows-pty-host` laufen weiter.
- [ ] `npm run check` grün.

## Comments
