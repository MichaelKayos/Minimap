---
stage: verify
---
# 03: Zeile „Claude Code (Hintergrunddienst)“

**What to build:** Eine Zeile zählt nach bestem Bemühen die Prozesse namens `claude` außerhalb der Prozessbäume von Minimap zusammen, als Schätzung beschriftet und als nicht von Minimap markiert.

**Type:** task

**Blocked by:** 02

**Status:** ready-for-agent

Plan: [spec.md](../spec.md).

## Abnahmekriterien

- [x] Erkennung je System beschrieben und mit Fixtures getestet (Prozesslisten unter `fixtures/systemmonitor/`).
- [x] Nicht gefunden: „nicht gefunden“ als Wort; nie eine Aktion, nie eine Aufschlüsselung je Session.
- [x] Keine Änderung an Claude Code, kein Aufruf von dessen Befehlen für die Messung.

## Comments

2026-12-16: Gebaut in Welle 3, Prüfung am Ende (Commits 67d407c7e, 0059fa25a, b039a27e8). check:fast gegen origin/main auf diesem Stand grün (12100 bestanden). Live-Prüfung steht aus. Entscheidungen zur Abnahme: Windows zeigt immer „nicht verfügbar“ (`tasklist` liefert keinen Elternprozess, PowerShell alle 2 s wäre nicht ruhig); gezählt werden nur Prozesse namens `claude` (auch `node`/`bun` mit dem Skript, Pfade unter `@anthropic-ai/claude-code/` oder `…/claude/versions/<x.y.z>`), nicht ihre Kinder; zu Minimap gehört, was über die Elternkette an Electron oder einem Terminal hängt; die Zeile zählt nicht zur Summe; eigene Tabelle „Nicht von Minimap“. Terminals und Systemmonitor teilen ein `ps` je Takt (`SharedProcessList`).

2026-12-16 (Orchestrator, Abschluss): Prüfungen auf dem integrierten Stand: lokal `quality:change -- --base origin/main` ohne Befund, `check:fast -- origin/main` grün (12147 bestanden); die CI (`checks.yml`) trägt der Orchestrator nach. Reviews (Spec, Integration, Standards): kein P0, P1 und P2 behoben. Review-Fixes: de24fe1c7 (Tabellen ohne Duplikate). Live gesehen: Zeile Claude Code „etwa …“ unter „Nicht von Minimap“; der Name „Claude Code (Hintergrunddienst)“ wird in der Spalte abgeschnitten. Von Hand bleibt nichts Weiteres.

2026-12-16 (Orchestrator, CI): `checks.yml` auf `feature/pr85-bau` (Lauf 49864779830): Schnellprüfung, ESLint, Unit-Tests mit Coverage, Build mit Budget, fallow mit Coverage und Node 26 grün; Plattform Windows grün im zweiten Versuch (erst zwei Fälle in `App.test.ts` wackelig, unverändert, zuvor grün), samt Rauchtest des Pakets; Plattform macOS bekam keinen Runner (nach 15 min ohne Schritt abgebrochen) und ist offen.

2026-12-17 (Orchestrator, nach Merge von main): `checks.yml` auf f036b65d1 (Lauf 49932637159) ganz grün, auch Plattform macOS und Windows; `read-model.test.ts` der Inbox scheiterte einmal, unverändert vom Lauf, im Wiederholungslauf grün. E2E Linux läuft im PR.
