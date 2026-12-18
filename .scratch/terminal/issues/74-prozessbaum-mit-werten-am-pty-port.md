---
stage: verify
---
# 74: `tree()` am PTY-Port: Prozesse mit PID, CPU und Speicher

**What to build:** `PtyHandle.processes()` wird `tree()` und liefert je Prozess `pid`, Name, CPU und Speicher; Unix über `ps` mit `pcpu` und `rss`, Windows zunächst nur PIDs und Namen aus dem Job-Objekt.

**Type:** task

**Status:** ready-for-agent

Plan: [Ein Terminal-Modell](../specs/ein-terminal-modell.md), [ADR 0026](../../../docs/adr/0026-ein-terminal-modell.md).

## Abnahmekriterien

- [x] Zusagen am Port beschrieben (wann `undefined`, wie alt die Werte höchstens sind, was unter Windows bis terminal/75 fehlt).
- [x] PTY-Konformitätssuite (`tests/pty/conformance.ts`, Fälle in `fixtures/pty/conformance-cases.json`) prüft `tree()` mit einem Kindprozess; der Ersatz in `tests/fakes/` besteht dieselbe Suite.
- [x] Die Frage beim Beenden (`shell-queries.ts`) nutzt `tree()`; ihr Verhalten bleibt.
- [x] Ein `ps` je Abfrage für alle Terminals zusammen, nicht je Terminal (Leistungsvertrag `*.performance.test.ts`).

## Comments

2026-12-16: Gebaut in Welle 1, Prüfung am Ende (Commits 60f03cadb, 3a9fa131d, a37032cbe, 81f8833a8). check:fast grün, PTY-Suite unter Linux 52/52. Offen: echte Windows-Suite (Fall `child` nur typgeprüft). Feld `command` statt `name`, weil die Frage beim Beenden die Befehlszeile braucht. Die Antwort von `ps` gilt bis 1 s; die Frage beim Beenden fragt dadurch höchstens einmal zu viel, nie zu wenig.

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: c6fe35c95 (frisches `ps` vor dem Schließen und Beenden). Von Hand: echte Windows-Suite (Fall `child` nur typgeprüft); die PTY-Suite lief unter Linux (52/52).

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
