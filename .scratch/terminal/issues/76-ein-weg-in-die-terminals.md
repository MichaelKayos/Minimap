---
stage: verify
---
# 76: Ein Weg hinein: Schreiben, Größe und Schließen nur über `terminals`

**What to build:** Jedes Schreiben, Ändern der Größe und Schließen eines Terminals geht über `terminals` (`createTerminals`) und wird gegen Besitz und `nextAccess` geprüft; ein Lint verbietet `write`, `resize` und `kill` eines `PtyHandle` außerhalb von `src/main/terminal/`.

**Type:** task

**Status:** ready-for-agent

Plan: [Ein Terminal-Modell](../specs/ein-terminal-modell.md), [ADR 0026](../../../docs/adr/0026-ein-terminal-modell.md).

## Abnahmekriterien

- [x] Lint-Regel in `eslint.config.js` (`allowedCalls`) mit Test unter `tests/lint/`; heutige Verstöße behoben, keine Ausnahme.
- [x] Routen von Shells und Sessions rufen dieselben Funktionen von `terminals`.
- [x] `src/main/terminal/CLAUDE.md` nennt den einen Weg; Rezept „Neue Art von Terminal“ unter `docs/howto/`.
- [x] Bestehende Tests grün ohne geänderte Erwartung.

## Comments

2026-12-16: Gebaut in Welle 1, Prüfung am Ende (Commits 6922ba235, 16d9a07f4, 3d07b4c8f, ab89fb5dd). check:fast gegen origin/main grün (1012 bestanden, 9 nur unter Windows). Lint `minimap/pty-handle-control` setzt am Typ `PtyHandle` an; `TerminalTarget` mit `terminals.write/resize/close`. Abweichung: das sichtbare git und der Dev-Server laufen über `startProgram` in `src/main/terminal/program-run.ts`, ohne Lebenszyklus. Offene Frage: Sollen beide eine eigene Art im Lebenszyklus werden?

2026-12-16: Entscheidung des Nutzers zur offenen Frage: sichtbares git und Dev-Server bleiben in diesem Lauf bei `startProgram`; eigenes Ticket terminal/80.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: 075621d80 (automatische Eingabe geht durch den Lebenszyklus). Von Hand bleibt nichts. Sichtbares git und Dev-Server bleiben bei `startProgram` (terminal/80).

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, Merge von main): main hat `projectService` in ESLint abgeschaltet, damit prüfte `pty-handle-control` nichts mehr. ESLint liest Typen jetzt wieder, nur für `src/main/**/*.ts` ohne Tests (43c71f0e8, etwa 15 s und 2,3 GB). Entscheidung des Nutzers am 17.12.: so behalten.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
