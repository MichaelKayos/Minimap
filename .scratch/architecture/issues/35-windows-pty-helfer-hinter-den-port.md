---
stage: verify
---
# 35: Windows-PTY-Helfer hinter den Port

**Früher:** `technik/69`

**What to build:** Die fünf `windows-pty*`-Dateien ziehen nach `src/main/adapters/node-pty/win32/` und erfüllen `PtyPort` direkt. Fehler beim Start werden Fakten im `PtyExit` statt übersetzter Text im Datenstrom; die Texte baut eine reine Funktion `terminalNotice(exit)` in `src/shared`.

**Type:** task

**Blocked by:** 21

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt C1. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- Erster Commit: nur verschieben (`windows-pty.ts`, `-host.ts`, `-process.ts`, `-da1.ts`, `-conpty.ts` mit Tests), keine inhaltliche Änderung.
- Zweiter Commit: Die als Daten eingeschobenen Texte (`windows-pty.ts:28,77,90,157`: Start fehlgeschlagen, Öffnen fehlgeschlagen, Zeitüberschreitung, Verbindung verloren) werden `PtyExit`-Varianten. `src/shared/terminal-notice.ts` liefert `terminalNotice(exit): string | undefined`; `terminals.ts` und `start-terminal.ts` rufen es. Die Texte bleiben wortgleich.
- `warmUp`, `shutdown` und `waitsForExitsOnQuit` ersetzen `startPtyHelper`, `stopPtyHelper`, `usesHelper` und `ptySpawnerFor`. Der Übergangsadapter aus Ticket 21 entfällt.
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

- [x] ESLint: node-pty ist nur unter `src/main/adapters/node-pty/**` importierbar, mit Test in `tests/lint/grenzen.test.ts`.
- [x] `utilityProcess` wird nur im Adapter importiert.
- [x] `terminalNotice` hat Unit-Tests für alle vier Exits; die Texte sind dieselben wie vorher, in beiden Sprachen.
- [x] `quit-drain.test.ts` läuft gegen einen falschen Port.
- [x] Die 36 vorhandenen Fälle zu `windows-pty` und `windows-pty-host` laufen weiter.
- [x] `npm run check` grün.

## Comments

- Umsetzung (8. Dezember 2026): Die fünf Dateien liegen jetzt in `src/main/adapters/node-pty/win32/` als `pty.ts` (Hauptprozess, vorher `windows-pty.ts`), `host.ts`, `process.ts`, `da1.ts`, `conpty.ts`, mit Tests; `fixtures/conpty-prologue.json` (aus testing/12) zog mit. `pty.ts` ist jetzt `windowsPty(log: Logger): PtyPort` (der Zustand des Helfers lebt in der Fabrik statt im Modul); der Übergangsadapter `win32-transition.ts` und sein Test sind weg. `compose.ts` baut den Port einmal (`ptyPortFor(platform.id, { windows: windowsPty(logger), unix: unixPty(logger) })`) und ruft `pty.warmUp()` statt `startPtyHelper()`; `quit-drain.ts` nimmt den Port (`waitsForExitsOnQuit`, `shutdown`) statt `usesHelper`/`stopHelper`. `npm run check` grün (380 Testdateien).
- Abweichungen vom Entwurf:
  - Ein Commit statt zwei (Vorgabe: ein Commit je Ticket). Die Dateien sind mit `git mv` verschoben, die Historie bleibt über `git log --follow` lesbar.
  - `PtyExit` steht jetzt in `src/shared/terminal.ts` (`ports/pty.ts` exportiert ihn weiter), weil `terminalNotice` in `shared` ihn braucht und `shared` nichts aus `main` importieren darf.
  - `terminalNotice(exit, texts?)`: Der zweite Parameter ist optional (die Texte einer Sprache, für die Tests); ohne ihn gilt die Sprache des Prozesses wie vorher im Helfer.
  - Protokoll des Helfers: Die Nachricht `start-failed` entfällt; `exit` trägt jetzt `beforeOutput` (keine Ausgabe des Programms, der ConPTY-Vorspann zählt nicht) und `killed` (der Helfer hat die PTY beendet). Der Hauptprozess gibt diese Fakten unverändert als `exited` weiter, weil nur der Helfer den Vorspann kennt. `terminalNotice` zeigt „Start gescheitert“ genau unter der alten Bedingung des Helfers (vor der Ausgabe, nicht beendet, Code ≠ 0). Die drei Fälle dazu in `host.test.ts` prüfen jetzt das `exit`.
  - `ports/logger.ts` hat jetzt `info`; dafür bekamen sechs Testdateien, die einen Logger von Hand bauen, ein `info` (claude-data, `unix.test.ts`, `new-session.test.ts`, `read-model.test.ts`).
  - Lint: eine `boundaries`-Regel in `eslint.config.js` (zwei Einträge in `policies`): node-pty ist in `src/main/**`, Preload und Oberfläche verboten, erlaubt nur in `adapters/node-pty/**` und in `*.test.ts` (`adapters/platform/win32.test.ts` startet ein echtes Terminal). Für shared, ports und Funktionen gelten die vorhandenen Regeln mit ihrer Meldung. `utilityProcess` prüft ein Test in `tests/lint/grenzen.test.ts` über die Quelldateien, keine ESLint-Regel: Die Electron-Sperre baut 31 parallel in `eslint.config.js`; dort muss `adapters/node-pty/win32/pty.ts` als erlaubter Electron-Import (oder in der Unterdrückungsliste) stehen.
  - `pty.test.ts` hat 19 Fälle: die 16 aus `windows-pty.test.ts`, angepasst an Port und Fakten (statt Text im Datenstrom), und drei aus `win32-transition.test.ts` (Start-Anfrage, Abbildung der kill-Arten, force wartet auf `started`). `host.test.ts` bleibt bei 20.
  - Kleine Pfadpflege außerhalb der Dateiliste: Kommentar in `scripts/measure-pty-start.mjs`, ein Pfad in `GLOSSARY.md` (PTY-Helfer). ADR 0008 nennt weiter die alten Dateinamen; sie ist ein Protokoll der Entscheidung.
- Verhalten:
  - Der Text kommt jetzt vom Aufrufer: `terminals.ts` und `start-terminal.ts` schicken `terminalNotice(exit)` durch denselben Ausgabefilter direkt vor `release()` und vor dem Ende, also an derselben Stelle im Strom wie vorher. Im Start-Terminal steht er wie vorher auch in `stdout` des Ergebnisses. Die Zeitmessung (`terminal:first-output`) zählt den Hinweis nicht mehr als Ausgabe, und `beforeOutput` zählt ihn nicht mehr (Ticket 21 nannte das).
  - Gilt jetzt auf allen Systemen: Endet unter macOS oder Linux ein Terminal ohne jede Ausgabe, ohne Beenden durch die App und mit Code ≠ 0, steht ebenfalls „Das Terminal konnte nicht gestartet werden (Code N).“ darin. Mit der Login-Shell kommt immer die Marke als Ausgabe, darum betrifft es praktisch nur den direkten Start, wenn `claude` stumm scheitert.
  - Windows: Bei drei gescheiterten Öffnungen in Folge endet das Terminal jetzt sofort mit `open-failed`, nicht erst mit dem folgenden `exit` des Helfers; startet der Helfer dazwischen neu, sieht das betroffene Terminal also „Öffnen nicht möglich“ statt „Verbindung abgebrochen“.
  - Wie entschieden: Ein zweites terminate des Start-Terminals eskaliert unter Windows nicht zu force (unverändert seit 53).
- Nicht geprüft (Windows, Ticket testarchitektur/16): Neustart des Helfers, die 30-s-Grenze, der Text bei verlorener Verbindung im echten Fenster, `?modulePath` aus dem neuen Ordner im Paket (`./process?modulePath`). Unter Linux nur gegen den falschen `utilityProcess` in `pty.test.ts`.
- E2E nicht ausgeführt (Koordinator): Terminal-Fälle der normalen Stufe und `tests/e2e/real/start.e2e.mjs`.
