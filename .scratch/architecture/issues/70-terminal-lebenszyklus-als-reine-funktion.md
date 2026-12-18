---
stage: verify
---

# 70: Terminal-Lebenszyklus als reine Funktion; ein Helfer fürs Beenden

**Früher:** `technik/129`

**What to build:** Besitz, das gestufte Beenden (3 s, dann 1 s), Größe vor dem Start und das Freigeben nach 10 s stehen in `terminals.ts` auf Tabellen auf Modulebene. Das Start-Terminal beendet auf eigene Art und steigert nie. Die Entscheidungen ziehen als reine Funktion nach `src/shared`.

**Type:** task

**Blocked by:** 69, terminal/24, 57

**Status:** resolved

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
- [x] E2E-Stufe `fake` ist grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 4.6.
- 2026-12-09, umgesetzt (70), nur unter Linux geprüft:
  - `src/shared/terminal-lifecycle.ts`: `next(state, event) → { state, effects }` für die Terminals zum Anhängen. Ereignisse: `attach-starting`, `attach-done`, `attach`, `resize`, `write`, `started`, `output`, `exit`, `close`, `detach-window`, `detach-all`, `timeout`. Wirkungen: `spawn`, `write`, `resize`, `kill`, `set-timer`, `clear-timer`, `show`, `show-held`, `end-output`, `report-exit`, `changed`, `refused`, `settled`, `lost`. Importiert nur Typen aus `shared/terminal`.
  - Der Helfer „bitten, nach N s hart beenden“ ist `beginEnding`/`stepEnding` (rein, in derselben Datei). Der Lebenszyklus nutzt ihn mit `hangup`, das Start-Terminal über `endGently(pty, 'terminate')` in `src/main/terminal-pty.ts`. Das Start-Terminal steigert damit nach 3 s ab dem Start zu `force` (neuer Test in `tests/unit/main/start-terminal.test.ts`). Ein weiterer Aufruf zum Beenden ist dort jetzt ohne Wirkung; vorher ging jedes Mal `terminate` an den Port, der ohnehin nur den ersten je Art ausführt.
  - Tabelle: `fixtures/terminal-lifecycle/cases.json` (17 Fälle, darunter die aus `tests/unit/main/terminals.test.ts` außer der Aufzeichnung der Zeiten und der Schreibmarke, die keine Entscheidung des Lebenszyklus sind). Die Invariante „nie zwei Prozesse, die in eine Session schreiben“ steht als Feld `invariant` darin; `tests/unit/shared/terminal-lifecycle.test.ts` prüft sie nach jedem Schritt jedes Falls. `tests/unit/main/terminals.test.ts` bleibt unverändert und grün.
  - Die Fristen (10 s, 3 s, 1 s, 5 s) stehen nur noch in `shared/terminal-lifecycle.ts`; `SHOW_ALL_AFTER_MS` zog aus `terminal-pty.ts` dorthin. `terminalOutput` in `terminal-pty.ts` (Zeitgeber für die Startmarke) nutzt das Start-Terminal weiter; das Anhängen nutzt `startFilter` direkt, sein 10-s-Zeitgeber ist eine Wirkung des Lebenszyklus.
  - Abweichung vom Entwurf: Das Umbenennen (`terminalForRenaming`) schreibt weiter direkt in die PTY des offenen Terminals, ohne Ereignis; es prüft nur, ob die PTY noch die offene ist. Die Wirkungen stehen in jeder Folge so, dass der Kill zuletzt kommt: Endet ein Prozess darauf sofort (synchron), sind seine Zeitgeber schon gesetzt und werden mit dem Ende gelöscht.
  - Zustand auf Modulebene in `terminals.ts` von 6 auf 5 (`lifecycle`, `runtimes`, `changed`, `screenRequests`, `lastScreenRequest`); Grenze in `tests/lint/zustand-auf-modulebene.test.ts` von 30 auf 29.
  - `VITEST_MAX_WORKERS=1 npm run check`: Exit 0 (465 Testdateien, 5173 Tests grün). `npm run test:pty`: Exit 0. `npm run quality:change -- --base feature/fundament`: „No issues in 8 changed files“, dead code 0, complexity 0, duplication 0.
  - Offen: „E2E-Stufe `fake` ist grün“ bleibt ohne Haken, E2E läuft beim Koordinator. Windows und macOS nicht geprüft; die Frist ab `started` ist für ConPTY gedacht und nur mit der Attrappe getestet.
- 2026-12-09, Review: zurück in den Bau.
  - Geprüft: `shared/terminal-lifecycle.ts` importiert nur Typen, keine Zeit, kein Node; Tabelle `fixtures/terminal-lifecycle/cases.json` mit 17 Fällen und der Invariante, die der Test nach jedem Schritt prüft; Fristen nur noch dort; `terminals.test.ts` unverändert; neuer Test fürs Steigern des Start-Terminals. `npx vitest run` für `tests/unit/shared/terminal-lifecycle.test.ts`, `tests/unit/main/terminals.test.ts`, `tests/unit/main/start-terminal.test.ts`, `tests/unit/main/terminal-pty.test.ts`, `tests/lint/zustand-auf-modulebene.test.ts`: 53 Tests grün. Keine neuen eslint-disable/fallow-ignore.
  - E2E `fake` abgehakt: Der Lauf `npm run check:full` des Koordinators auf `feature/fundament` bei 4ebcace3 (enthält 0c2638ef) endete mit Exit 0, „E2E (fake) abgeschlossen: 101 Fälle bestanden, 6 übersprungen“; `npm run check` darin grün (467 Testdateien, 5226 Tests).
  - Fehler (Rückschritt): `closeTerminal` meldet dem Fenster das Ende mit `stopping: true` nicht mehr, wenn der Prozess auf `hangup` sofort (synchron) endet. In `close` stehen `report-exit` und `changed` hinter den Wirkungen von `detach`, also hinter dem Kill. Der Kill löst in `dispatch` verschachtelt das Ereignis `exit` aus; das entfernt die PTY aus `lifecycle.ending` und danach ihre `Runtime`, und `report-exit` findet keinen `owner` mehr. Nachgestellt mit `fakePtyPort({ onKill: (pty) => pty.exit() })` (wie im Test der Zeiten in `terminals.test.ts`): `attachTerminal` und dann `closeTerminal` schickt bei 0c2638ef nichts an das Fenster, bei 0c2638ef^ `terminal.exit` mit `stopping: true`. Die echten Adapter melden das Ende heute asynchron, der Port verspricht das aber nicht, und der Kommentar oben sagt, ein sofortiges Ende sei durch „Kill zuletzt“ abgedeckt.
  - Zu tun: In `close` `report-exit` (und `changed`) vor die Wirkungen von `detach` stellen, oder `dispatch` verschachtelte Ereignisse erst nach den laufenden Wirkungen ausführen lassen; die Tabelle und `terminals.test.ts` um einen Fall „close, Prozess endet sofort auf hangup“ ergänzen, der die Meldung `stopping` prüft.
  - Nicht geprüft: Windows (ConPTY, Frist ab `started`) und macOS.
- 2026-12-09, Rückschritt aus dem Review behoben (nur unter Linux geprüft):
  - Erst rot: neuer Fall in `fixtures/terminal-lifecycle/cases.json` („Schließen, der Prozess endet sofort auf hangup“, jetzt 18 Fälle) und in `tests/unit/main/terminals.test.ts` mit `fakePtyPort({ onKill: (pty) => pty.exit() })`, der die Meldung `terminal.exit` mit `stopping: true` prüft. Beide schlugen fehl (das Fenster bekam nichts).
  - Gewählt: die Reihenfolge in `close`, nicht eine Warteschlange in `dispatch`. `detach` nimmt Meldungen (`notices`) an, die nach `clear-timer`/`end-output` und vor den Wirkungen des Beendens stehen; `close` gibt dort `report-exit` (stopping) und `changed` hinein. Die Folge ist jetzt `clear-timer`, `end-output`, `report-exit`, `changed`, `set-timer force`, `kill`. So bleibt „Kill zuletzt“ erhalten: Endet der Prozess sofort, sind seine Zeitgeber gesetzt und `report-exit` hat die `Runtime` noch gesehen. Der Reducer bleibt rein, die Regel steht in der Tabelle und nicht in der Ausführung; `terminals.ts` bleibt unverändert (80 arbeitet parallel daran). Eine Warteschlange in `dispatch` hätte den Fehler für alle Folgen behoben, aber die Reihenfolge der Wirkungen von der Tabelle getrennt und jedes synchrone Ende (auch `force` im Zeitgeber) verschoben.
  - Die anderen synchronen Wege bleiben richtig: `detach-window` und `detach-all` melden nur `changed` nach dem Kill, das braucht keine `Runtime`; der Test der Zeiten (`onKill` endet sofort) bleibt grün. In 7 bestehenden Fällen der Tabelle rückten `report-exit` und `changed` vor `set-timer`/`kill`.
  - `VITEST_MAX_WORKERS=1 npm run check`: Exit 0 (467 Testdateien, 5229 Tests grün, nach Rebase auf `feature/fundament`). `npm run test:pty`: Exit 0. `npm run quality:change -- --base feature/fundament`: „No issues in 3 changed files“, dead code 0, complexity 0, duplication 0.
- 2026-12-09, Review (zweite Runde, c0b8492a): Alle Kriterien halten.
  - Der Rückschritt ist behoben: `close` gibt `report-exit` (stopping) und `changed` über `detach` vor `set-timer force`/`kill`. Der neue Test in `tests/unit/main/terminals.test.ts` und der neue Fall der Tabelle scheitern mit `shared/terminal-lifecycle.ts` von `c0b8492a^` und laufen mit der Behebung durch.
  - Die 7 geänderten Fälle der Tabelle: je Schritt gleiche Ereignisse und dieselbe Menge an Wirkungen, nur `report-exit`/`changed` rückten vor `set-timer`/`kill` (per Skript verglichen); kein Fall entfernt oder abgeschwächt, Invariante unverändert. `terminals.ts` unverändert.
  - Andere synchrone Enden: `detach-window` und `detach-all` haben hinter dem Kill nur `changed` (braucht keine `Runtime`); bei mehreren PTYs räumt ein verschachteltes `exit` nur die eigene PTY weg, die folgenden haben ihre `Runtime` noch. `force` im Zeitgeber setzt `give-up`/`lost` vor dem Kill; ein sofortiges Ende löscht sie und meldet `settled`. Der Test der Zeiten mit `onKill: (pty) => pty.exit()` bleibt grün.
  - `npx vitest run` für `terminal-lifecycle.test.ts`, `terminals.test.ts`, `start-terminal.test.ts`, `terminal-pty.test.ts`, `zustand-auf-modulebene.test.ts`: 55 Tests grün. ESLint der geänderten Dateien und Typprüfung grün; keine neuen Unterdrückungen.
  - Hinweis: Der E2E-Lauf `fake` des Koordinators (4ebcace3) liegt vor dieser Behebung; die Behebung ändert nur die Reihenfolge der Meldung beim Schließen. Der nächste Wellenlauf deckt sie ab. Windows und macOS nicht geprüft.
