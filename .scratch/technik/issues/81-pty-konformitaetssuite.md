# 81: PTY-Konformitätssuite

**What to build:** Eine Suite beschreibt das Verhalten, das jeder `PtyPort`-Adapter erfüllen muss. Sie läuft in den Unit-Tests gegen den `FakePty` und auf Wunsch gegen echtes node-pty. Ein Rust-Adapter müsste später dieselben Fälle bestehen.

**Type:** task

**Blocked by:** 69

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt C4. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `src/main/adapters/node-pty/conformance.ts`: Fälle für Echo, Größenänderung, Exit-Code und Signal, Ende erst nach den letzten Daten, Idempotenz von `kill`, `force` vor `started`, Ende vor der ersten Ausgabe (`beforeOutput`), ganze Zeichen an Blockgrenzen.
- Gegen echtes node-pty als eigenes Vitest-Projekt, das `/bin/sh` startet; nicht Teil von `npm run check`, sondern ein eigener Befehl (`npm run test:pty`).
- Die Fälle sind als Daten beschrieben (Name, Eingaben, Erwartung), soweit das geht.

## Dateien

- neue Suite und Vitest-Projekt
- `vitest.config.ts`, `package.json`
- `docs/electron-testing.md`

## Risiken

- Der Lauf gegen den Windows-Adapter geht nur unter Windows (Ticket 91).

## Abnahmekriterien

- [ ] Die Suite läuft in `npm run check` gegen den `FakePty`.
- [ ] `npm run test:pty` läuft unter Linux gegen echtes node-pty grün; die Ausgabe steht unter „Comments“.
- [ ] Wie die Suite unter Windows und macOS läuft, steht in `docs/electron-testing.md`.
- [ ] Die Werte von `scripts/measure-pty-start.mjs` und `scripts/measure-terminal.mjs` stehen als Ausgangswerte unter „Comments“, soweit die Skripte unter Linux laufen.
- [ ] `npm run check` grün.

## Comments
