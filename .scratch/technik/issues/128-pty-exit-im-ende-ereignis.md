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

- [x] Kein Aufruf von `terminalNotice` in `src/main`.
- [x] `-1000` kommt in `src/renderer` nicht mehr vor.
- [x] Komponententest: Für jede Art von `PtyExit` zeigt das Terminal den Hinweis in der Sprache der App.
- [ ] E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
- 2026-12-09, umgesetzt (Linux). `VITEST_MAX_WORKERS=1 npm run check` Exit 0 (fallow nur berichtend); `npm run test:pty` grün (Windows-ConPTY-Lauf übersprungen, technik/91); `npm run quality:change -- --base feature/fundament`: "No introduced issues in 21 changed files".
- Umsetzung: `TerminalExit` trägt `exit: PtyExit` statt `exitCode`; neues Ereignis `newSession.terminalExit` (`StartTerminalExit`: `requestId`, `exit`) für den Start-Terminal. `TerminalPane.vue` und `StartTerminal.vue` rufen `terminalNotice(exit, m().failures.terminal)` und schreiben den Hinweis selbst ins Terminal. `CONNECTION_LOST_EXIT_CODE` ist entfallen; `reconnects` und `exitFollowUp` prüfen `exit.kind === 'host-lost'`. `exitCodeOfPty` liegt jetzt in `src/shared/terminal.ts` (Hauptprozess für das Ergebnis des Starts, Oberfläche für Code 0 und `attachEnded`); `exitCodeOf` ist dort nicht mehr exportiert.
- Abweichungen: (1) Das Ergebnis des Starts (`ShellResult`) trägt den Hinweis nicht mehr in `stdout` und meldet bei `host-lost` Exit-Code 1 statt -1000; `PtyExit` geht über das Ereignis `newSession.terminalExit` an das Fenster, nicht über das Ergebnis (das bleibt ein `ShellResult` für `startNewSession`). Die Fehlermeldung `endedInTerminal` nutzt nur den Code. (2) Der Hinweis steht jetzt nach der letzten Ausgabe, nicht mehr im Datenstrom (läuft nicht mehr durch `screen.receive` des Settle-Detektors, der beim Ende ohnehin aufhört). (3) Der Test der Oberfläche liegt in `tests/unit/renderer/src/components/TerminalPane.test.ts` und `StartTerminal.test.ts` (alle vier Arten, de und en); die PTY-Konformität (`fixtures/pty/conformance-cases.json`) bleibt unverändert, da der Port-Vertrag gleich blieb.
- Nicht geprüft: E2E-Stufe `fake` (läuft der Koordinator nach dem Merge), Windows, macOS, die gestartete App.
- Stage bleibt unverändert, weil die E2E-Stufe `fake` noch aussteht.
