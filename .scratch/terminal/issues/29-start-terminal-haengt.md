---
stage: verify
---

# 29: Das Start-Terminal kann für immer hängen

**What to build:** Das Start-Terminal kann für immer hängen.

**Type:** bug

**Blocked by:** –

**Status:** resolved

Plan: [Politur](../../architecture/specs/politur.md), Paket 1.7. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

Das Start-Terminal kann für immer hängen. Belege im Review, Abschnitt laut Bezug unten.

## Entwurf

Bezug: Review 3.7. **Was:** Das Start-Terminal läuft durch denselben Lebenszyklus wie jedes Terminal (eigene ID); `terminal-pty.ts` als zweiter Ausführer der Ende-Wirkungen entfällt. Ein Start endet auch bei `lost`.

## Abnahmekriterien

- [x] Ein Test: Überlebt der Prozess das harte Beenden, endet der Start mit einem Ergebnis; scheitert vorher.
- [x] Es gibt einen Ausführer der Wirkungen, nicht zwei.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 1.
- 2026-12-09, umgesetzt auf `pol/terminal-29` (Kriterien offen bis zur Prüfung nach der Welle):
  - Das Start-Terminal hat im Lebenszyklus eine eigene PTY-Nummer (`starts` in `next`, Ereignisse `start`, `start-write`, `start-resize`, `start-close`, `start-stop`, Wirkung `start-ended`). Fenster-Ende (`detach-window`) und App-Ende (`detach-all`) beenden es mit; `pendingTerminalExits` wartet beim Beenden auch auf endende Starts.
  - Ein Ausführer: `dispatch` in `src/main/terminal/terminals.ts` (`openStartTerminal`, `track` für beide Arten). `endGently` und `terminalOutput` in `terminal-pty.ts` sind entfallen; `start-terminal.ts` baut nur noch PTY, Ausgabe und Ergebnis.
  - Bei `lost` endet der Start mit Code 1 und der gesammelten Ausgabe; das Fenster bekommt kein erfundenes `terminalExit`. Ein Start ohne ID gibt keine Reservierung; die Frist ist dieselbe wie beim Trennen eines `attach` (3 s, dann `force`, dann 5 s).
  - Test `tests/unit/main/terminal/start-terminal.test.ts` („Überlebt der Prozess das harte Beenden“) scheiterte vor der Änderung: `AssertionError: expected Symbol(hängt) to deeply equal { stdout: 'Trust this folder?', …(2) }` (der Start hing auch 8 s nach dem Schließen). Drei Fälle `Start-Terminal: …` in `fixtures/terminal-lifecycle/cases.json`.
  - Geprüft: `check:fast`, `typecheck`, `oxlint`, `eslint` auf den geänderten Dateien, `quality:change -- --base feature/fundament` (keine neuen Befunde), E2E fake (Start mit Vertrauensfrage, Starts aus dem Board, Projekt einrichten) und real („Zweite Stufe: echte Plattform“: 3 bestanden, 1 übersprungen). Kein volles `npm run check` (Speicher).
- 2026-12-10, Abschluss Welle 1: `npm run check` grün (488 Testdateien, 5431 Tests), `npm run quality:change -- --base origin/feature/new-areas-codebase-quality-session-templates` ohne neuen Befund, `npm run test:e2e` grün (alle vier Stufen), CI auf PR 20 (Stand `82069c59`) grün unter Windows und macOS ([Prüfungen](https://github.com/MichaelKayos/Minimap/actions/runs/48430841464), [Electron E2E](https://github.com/MichaelKayos/Minimap/actions/runs/48430841478); unter macOS im zweiten Lauf, der erste scheiterte am Wackelfall aus terminal/31). Alle Kriterien abgehakt, in die Prüfspalte.
- 2026-12-10, Nachprüfung unter Windows: Der Regressionstest simuliert einen Prozess, der auch nach hartem Beenden weiterläuft. Der Start endet mit Code 1 und der bis dahin gesammelten Ausgabe. Start- und Session-Terminals führen die Wirkungen über dieselbe Dispatch-Funktion aus. Die gezielten Lifecycle-, Hauptprozess- und IPC-Tests waren grün.
