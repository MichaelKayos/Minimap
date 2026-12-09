# 129: Terminal-Lebenszyklus als reine Funktion; ein Helfer fürs Beenden

**What to build:** Besitz, das gestufte Beenden (3 s, dann 1 s), Größe vor dem Start und das Freigeben nach 10 s stehen in `terminals.ts` auf Tabellen auf Modulebene. Das Start-Terminal beendet auf eigene Art und steigert nie. Die Entscheidungen ziehen als reine Funktion nach `src/shared`.

**Type:** task

**Blocked by:** 128, terminal/24, 114

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 4.6. Plan: [Fundament](../specs/fundament.md), Welle 3.

## Entwurf

- `src/main/terminals.ts:23,34-44,115,219-249`; `start-terminal.ts:48-50` sendet einmal `terminate`.
- `src/shared/terminal-lifecycle.ts`: `next(state, event) → { state, effects }` mit Ereignissen (anhängen, trennen, Größe, gestartet, Ausgabe, Ende, Zeit abgelaufen) und Wirkungen (starten, schreiben, Größe setzen, Kill einer Art, Zeitgeber setzen und löschen, melden). `terminals.ts` führt nur noch die Wirkungen aus.
- Ein Helfer „bitten, nach N s hart beenden“ für Anhängen und Start-Terminal.
- Die Fälle als JSON-Tabelle (Folge von Ereignissen, erwartete Wirkungen).
- Die Regel „nie zwei Prozesse, die in eine Session schreiben“ steht als Invariante in der Tabelle.

## Abnahmekriterien

- [x] `src/shared/terminal-lifecycle.ts` ist rein (keine Zeit, kein Node) und hat eine Tabelle mit den Fällen aus `tests/unit/main/terminals.test.ts`.
- [x] `terminals.ts` hält keine Entscheidung über Reihenfolge oder Fristen mehr.
- [x] Das Start-Terminal steigert zum harten Beenden (Test).
- [ ] E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
- 2026-12-09, umgesetzt (technik/129), nur unter Linux geprüft:
  - `src/shared/terminal-lifecycle.ts`: `next(state, event) → { state, effects }` für die Terminals zum Anhängen. Ereignisse: `attach-starting`, `attach-done`, `attach`, `resize`, `write`, `started`, `output`, `exit`, `close`, `detach-window`, `detach-all`, `timeout`. Wirkungen: `spawn`, `write`, `resize`, `kill`, `set-timer`, `clear-timer`, `show`, `show-held`, `end-output`, `report-exit`, `changed`, `refused`, `settled`, `lost`. Importiert nur Typen aus `shared/terminal`.
  - Der Helfer „bitten, nach N s hart beenden“ ist `beginEnding`/`stepEnding` (rein, in derselben Datei). Der Lebenszyklus nutzt ihn mit `hangup`, das Start-Terminal über `endGently(pty, 'terminate')` in `src/main/terminal-pty.ts`. Das Start-Terminal steigert damit nach 3 s ab dem Start zu `force` (neuer Test in `tests/unit/main/start-terminal.test.ts`). Ein weiterer Aufruf zum Beenden ist dort jetzt ohne Wirkung; vorher ging jedes Mal `terminate` an den Port, der ohnehin nur den ersten je Art ausführt.
  - Tabelle: `fixtures/terminal-lifecycle/cases.json` (17 Fälle, darunter die aus `tests/unit/main/terminals.test.ts` außer der Aufzeichnung der Zeiten und der Schreibmarke, die keine Entscheidung des Lebenszyklus sind). Die Invariante „nie zwei Prozesse, die in eine Session schreiben“ steht als Feld `invariant` darin; `tests/unit/shared/terminal-lifecycle.test.ts` prüft sie nach jedem Schritt jedes Falls. `tests/unit/main/terminals.test.ts` bleibt unverändert und grün.
  - Die Fristen (10 s, 3 s, 1 s, 5 s) stehen nur noch in `shared/terminal-lifecycle.ts`; `SHOW_ALL_AFTER_MS` zog aus `terminal-pty.ts` dorthin. `terminalOutput` in `terminal-pty.ts` (Zeitgeber für die Startmarke) nutzt das Start-Terminal weiter; das Anhängen nutzt `startFilter` direkt, sein 10-s-Zeitgeber ist eine Wirkung des Lebenszyklus.
  - Abweichung vom Entwurf: Das Umbenennen (`terminalForRenaming`) schreibt weiter direkt in die PTY des offenen Terminals, ohne Ereignis; es prüft nur, ob die PTY noch die offene ist. Die Wirkungen stehen in jeder Folge so, dass der Kill zuletzt kommt: Endet ein Prozess darauf sofort (synchron), sind seine Zeitgeber schon gesetzt und werden mit dem Ende gelöscht.
  - Zustand auf Modulebene in `terminals.ts` von 6 auf 5 (`lifecycle`, `runtimes`, `changed`, `screenRequests`, `lastScreenRequest`); Grenze in `tests/lint/zustand-auf-modulebene.test.ts` von 30 auf 29.
  - `VITEST_MAX_WORKERS=1 npm run check`: Exit 0 (465 Testdateien, 5173 Tests grün). `npm run test:pty`: Exit 0. `npm run quality:change -- --base feature/fundament`: „No issues in 8 changed files“, dead code 0, complexity 0, duplication 0.
  - Offen: „E2E-Stufe `fake` ist grün“ bleibt ohne Haken, E2E läuft beim Koordinator. Windows und macOS nicht geprüft; die Frist ab `started` ist für ConPTY gedacht und nur mit der Attrappe getestet.
