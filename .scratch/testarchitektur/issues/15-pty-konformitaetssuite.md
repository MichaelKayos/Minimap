# 15: PTY-Konformitätssuite

**Früher:** `testing/13`, davor `technik/81`

**What to build:** Eine Suite beschreibt das Verhalten, das jeder `PtyPort`-Adapter erfüllen muss. Sie läuft in den Unit-Tests gegen den `FakePty` und auf Wunsch gegen echtes node-pty. Ein Rust-Adapter müsste später dieselben Fälle bestehen.

**Type:** task

**Blocked by:** architecture/35

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt C4. Plan: [Tauri-Bereitschaft](../../architecture/specs/tauri-readiness.md).

## Entwurf

- `src/main/adapters/node-pty/conformance.ts`: Fälle für Echo, Größenänderung, Exit-Code und Signal, Ende erst nach den letzten Daten, Idempotenz von `kill`, `force` vor `started`, Ende vor der ersten Ausgabe (`beforeOutput`), ganze Zeichen an Blockgrenzen.
- Gegen echtes node-pty als eigenes Vitest-Projekt, das `/bin/sh` startet; nicht Teil von `npm run check`, sondern ein eigener Befehl (`npm run test:pty`).
- Die Fälle sind als Daten beschrieben (Name, Eingaben, Erwartung), soweit das geht.

## Dateien

- neue Suite und Vitest-Projekt
- `vitest.config.ts`, `package.json`
- `docs/electron-testing.md`

## Risiken

- Der Lauf gegen den Windows-Adapter geht nur unter Windows (Ticket 16).

## Abnahmekriterien

- [x] Die Suite läuft in `npm run check` gegen den `FakePty`.
- [x] `npm run test:pty` läuft unter Linux gegen echtes node-pty grün; die Ausgabe steht unter „Comments“.
- [x] Wie die Suite unter Windows und macOS läuft, steht in `docs/electron-testing.md`.
- [ ] Die Werte von `scripts/measure-pty-start.mjs` und `scripts/measure-terminal.mjs` stehen als Ausgangswerte unter „Comments“, soweit die Skripte unter Linux laufen.
- [x] `npm run check` grün.

## Comments

- Umsetzung (8. Dezember 2026): 15 Fälle als Daten in `tests/pty/conformance-cases.json` (Programm, Schritte, Erwartung), Ausführung in `tests/pty/conformance.ts` (`describeConformance(name, treiber)`). Treiber: `conformance.fake.test.ts` (`FakePty`, in `npm test`), `conformance.unix.pty.test.ts` (echtes node-pty über `unixPty`, `/bin/sh`, `/bin/cat`, `sleep`), `conformance.win32.pty.test.ts` (angemeldet, übersprungen mit Grund). `npm run test:pty` = `vitest run -c vitest.pty.config.ts` (eigene Konfiguration; `vitest.config.ts` nimmt `*.pty.test.ts` aus dem Projekt `node`). Fälle: started (laufend, nicht startbar), Echo, Exit-Code, Ende nach der letzten Ausgabe und genau einmal, `beforeOutput`, ganze Codepunkte bei einzeln geschickten Bytes, `write`/`resize`/`kill` nach dem Ende, `kill` je Art doppelt (hangup, terminate), `force` gegen ein Programm, das hangup und terminate ignoriert, `force` vor `started`, Größenänderung vor der ersten Ausgabe.
- Ausgabe von `npm run test:pty` unter Linux (3 Läufe, alle grün):
  ```
  ✓ |pty| conformance.unix.pty.test.ts (15 tests) 2997ms
  ✓ |pty| conformance.win32.pty.test.ts (1 test | 1 skipped)
  Tests  15 passed | 1 skipped (16)
  Übersprungen: conformance.win32.pty.test.ts › … Grund: Braucht Electron (utilityProcess) unter Windows; Ticket 16.
  ```
- Abweichungen vom Entwurf:
  - Suite und Fälle liegen in `tests/pty/` statt in `src/main/adapters/node-pty/conformance.ts`: `tests/lint/feste-texte.test.ts` prüft jede Nicht-Test-Datei unter `src` auf feste deutsche Texte, und die Meldungen der Suite sind deutsch. Die Treiber (`*.test.ts`) liegen weiter im Adapterordner. `tsconfig.node.json` nimmt `tests/pty/**` auf.
  - Eigene `vitest.pty.config.ts` statt eines Projekts in `vitest.config.ts`: Ein Projekt dort liefe in `npm test` mit.
  - Die Fälle sind eine JSON-Datei mit einer kleinen Schritt-Sprache; die Programme sind abstrakt und jeder Treiber bildet sie ab (der Fake per `output`/`exit`, node-pty per `sh -c`).
- Befunde zum Vertrag, keiner davon ein Bruch:
  - Unix: Ein Programm, das sich nicht starten lässt (`/nonexistent/...`), liefert `started: true`, dann Ausgabe „execvp(3) failed“ und Exit-Code 1. `started: false` kann der Unix-Adapter nicht melden („wenn der Adapter es sagen kann“); der Fall prüft darum nur „started erfüllt sich, genau ein Ende, Code ≠ 0“.
  - Der Fall „force vor started“ prüft unter Unix nur, dass force sofort beendet; dort ist `started` ohnehin schon erfüllt. Das Warten auf `started` prüft `unix.test.ts` bzw. `handle` und der Windows-Lauf (Ticket 16).
  - Der `FakePty` bildet „je Art einmal“ nicht nach (`kills` zählt jeden Aufruf); die Suite prüft darum nur die Wirkung (ein Ende, `killed`), nicht die Zahl der Aufrufe.
- Offen: Kriterium „Die Werte von `scripts/measure-pty-start.mjs` und `scripts/measure-terminal.mjs` stehen als Ausgangswerte unter Comments, soweit die Skripte unter Linux laufen“: Beide Skripte brechen unter Linux mit „Aufruf unter Windows“ ab (prüfen `process.platform !== 'win32'`, brauchen `claude.exe` und ConPTY). Es gibt unter Linux keine Werte; die Messung gehört zu Ticket 44. Das Kriterium bleibt offen.
- Nicht geprüft: Lauf von `npm run test:pty` unter macOS (sollte wie unter Linux gehen) und der Windows-Adapter gegen die Suite (braucht Electron; der Treiber mit `cmd.exe`-Programmen fehlt noch; Ticket 16). E2E nicht ausgeführt.
- `npm run check` grün (3915 Tests bestanden, 15 übersprungen; fallow nur berichtend: `conformance.ts` taucht in der Komplexitätsliste auf).
- 108 (Review, 2026-12-08): Umsetzung (`61144a7`) ist im Stand von `fund/technik-108` vorhanden. Kein `stage` gesetzt, richtig: das Kriterium zu `scripts/measure-pty-start.mjs` und `scripts/measure-terminal.mjs` ist offen (Messung unter Windows, Ticket 16). Status bleibt `ready-for-agent`.

- 2026-12-12, Welle 0. Die Pfade lauten inzwischen scripts/measure/measure-pty-start.mjs und scripts/measure/measure-terminal.mjs. Beide starten eine eigene Claude-Session unter Windows in einem bereits vertrauten Ordner. Ein Linux-Ausgangswert lässt sich damit nicht gewinnen. Den nativen Windows-Nachweis führen terminal/55 und 17.

- 2026-12-12, Integrierter Stand `46a3b850a` unter Windows x64. `npm run check` mit `MINIMAP_TEST_WORKERS=3` bestanden, 773 Dateien, 9.083 Tests bestanden und 36 übersprungen. Typprüfung, Lint, Build, Einstiegsbudget und gemessene Qualität grün. `npm run quality:change -- --base 47ca5910c` bestanden, keine neue Komplexität, Duplikate oder toter Code.
