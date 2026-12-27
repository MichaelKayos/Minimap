---
stage: verify
---
# 78: Flusskontrolle für alle Terminals, direkte Terminals halten

**What to build:** Die Quittung (`ack`) und die Flusskontrolle aus `output-flow.ts` gelten für jede Art; direkte Terminals bekommen beim Neuladen denselben Rohpuffer wie Shells.

**Type:** task

**Blocked by:** 73, 77

**Status:** ready-for-agent

Plan: [Ein Terminal-Modell](../specs/ein-terminal-modell.md), [ADR 0026](../../../docs/adr/0026-ein-terminal-modell.md).

## Abnahmekriterien

- [x] Ein langsames Fenster bremst nur sein eigenes Terminal (Test mit falscher Uhr).
- [x] Ein direktes Terminal zeigt nach dem Neuladen den letzten Bildschirm (Puffer `shell-replay.ts`, umbenannt in einen Puffer für Terminals).
- [x] `claude attach` und Start-Terminal ohne Puffer, wie in ADR 0026.
- [x] Leistungsvertrag `terminal-output.performance.test.ts` angepasst und begründet.

## Comments

2026-12-16: Gebaut (Commits 87791b48e, 317d2abda, 2bca8b796). Entscheidungen: Quittung je Art als eigenes Ereignis wie beim Schreiben (`ack` für Sessions, `start-ack`, `shell-ack`), eine Wirkung `acked`; `trackPty` legt die Flusskontrolle für jede PTY an, das Start-Terminal sendet dafür über `show` aus `openStartTerminal` statt selbst zu `publish`en. Die Wirkungen für Shells heißen jetzt allgemein `hold`, `away`, `replay` (statt `shell-hold`, `shell-away`, `shell-replay`); `reattached` ging in `replay` auf (die neue Seite eines direkten Terminals bekommt Verbindung, Kennung und Puffer wie eine Shell). `shell-replay.ts` heißt `terminal-replay.ts` (`terminalReplay`, `TERMINAL_REPLAY`). In der Oberfläche bestätigen `TerminalPane` und `StartTerminal` über `useOutputAcks`; `ShellTerminal` behält bis terminal/79 seine eigene Quittung. Damit `TerminalPane.vue` unter `max-lines` bleibt, ist `holdsKeys` auf eine Zeile verkürzt. Leistungsvertrag: Die Seite bestätigt jede Sendung, die Zahlen bleiben; neu ein Fall ohne Quittung (zwei Sendungen zu 64 KiB, dann hält die PTY an). Berührte E2E (nicht ausgeführt): 07, 05, 25 (Shell neuladen, `replay`), 28, 70 (Codex als Shell), alle mit Start-Terminal (01, 30-autopilot-start) und `messen/eingabe-latenz`. Kein E2E für ein direktes Terminal (kein Ersatz-Anbieter für Gemini); Kriterium 2 ist mit `tests/unit/main/ipc/routes/terminal.direct.test.ts` belegt, in der App noch nicht gesehen.

2026-12-16: Gebaut in Welle 3, Prüfung am Ende (Commits 87791b48e, 317d2abda, 2bca8b796, a17fa5b89). check:fast gegen origin/main auf genau diesem Stand grün (12072 bestanden, 25 übersprungen; Fast-Forward, kein erneuter Lauf). Im Log viele Zeilen „Zustimmung zur Vorbereitung lesen: TypeError … 'commands'“ ohne scheiternden Test, am Ende klären. Direktes Terminal nach Neuladen in der App nicht gesehen (kein Ersatz-Anbieter für Gemini). Berührte E2E: 01, 05, 07, 25, 28, 30, 70, `messen/eingabe-latenz`.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. E2E lokal (Linux): Kern 39 bestanden; Specs des Laufs (72, 73, 05b, 25–28) 26 bestanden. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: 30845eed0 (verborgene Fenster ungedrosselt, damit der Fluss nicht stockt). Von Hand: direktes Terminal nach dem Neuladen in der App (kein Ersatz-Anbieter für Gemini); Kriterium 2 ist durch `tests/unit/main/ipc/routes/terminal.direct.test.ts` belegt.

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
