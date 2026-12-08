# 128: `PtyExit` im Ende-Ereignis; der Hinweistext entsteht in der Oberfläche

**What to build:** Der Hauptprozess schreibt den übersetzten Hinweis zum Ende eines Terminals in den Datenstrom, `terminal.exit` trägt nur `exitCode`, und die Oberfläche erkennt den verlorenen Helfer an `-1000`. Ein Backend in Rust bräuchte dafür den Textkatalog.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.6. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- `src/main/terminals.ts:125-126` und `start-terminal.ts:113-114` schreiben den Text aus `terminalNotice`; `src/shared/terminal.ts:50-55` beschreibt das Ereignis; `TerminalPane.vue:347` prüft `-1000`; `terminal-pty.ts:9-12` bildet auf den Code ab.
- `terminal.exit` und das Ergebnis des Starts tragen `PtyExit` (liegt schon in `src/shared/terminal.ts:39-47`). Die Oberfläche ruft `terminalNotice` und schreibt den Hinweis selbst ins Terminal.
- Der Hauptprozess importiert `terminalNotice` nicht mehr.

## Abnahmekriterien

- [ ] Kein Aufruf von `terminalNotice` in `src/main`.
- [ ] `-1000` kommt in `src/renderer` nicht mehr vor.
- [ ] Komponententest: Für jede Art von `PtyExit` zeigt das Terminal den Hinweis in der Sprache der App.
- [ ] E2E-Stufe `fake` ist grün.
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
