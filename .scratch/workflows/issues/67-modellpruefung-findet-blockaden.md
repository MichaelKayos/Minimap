---
stage: verify
---

# 67: Modellprüfung findet Schritte, die sicher blockieren

**What to build:** „Prüfen“ meldet drei Fehler, die heute erst beim Start oder im Lauf auffallen: das Recht „Voll“ für einen Auftrag in einer neuen Session (die App gibt höchstens „Bearbeiten“, der Start scheitert), eine parallele Verzweigung mit mehreren Eingängen und mehreren Ausgängen ohne vorherige Aufteilung, und einen Auftrag, der mit `/` oder `!` beginnt und deshalb nie gesendet wird.

**Type:** task

**Status:** ready-for-human

Herkunft: [Wertstrom](../../../docs/wertstrom/luecken.md) · Lücke 5 · Einstieg `src/shared/workflows/validation.ts`, `join` in `engine/routing.ts`, `instruction` in `src/main/app/workflow-session-delivery.ts`

Als Autor eines Workflows möchte ich Sackgassen vor dem Veröffentlichen sehen, damit ein Lauf nicht mitten in der Arbeit steht.

## Abnahmekriterien

- [x] Alternative Wege, die in eine parallele Verzweigung münden, ergeben einen Befund mit Knoten und Abhilfe.
  - Prüfung: standard · Unit-Test der Modellprüfung · manual
  - Beleg: test · tests/unit/shared/workflows/validation.test.ts (blockedJoin) · 0091c39c2
- [x] Ein Auftrag mit `/` oder `!` am Anfang ergibt einen Befund; `.minimap/workflows/autopilot.bpmn` ist entsprechend korrigiert.
  - Prüfung: standard · Unit-Test und Prüfung der Projekt-Workflows · manual
  - Beleg: test · tests/unit/shared/workflows/validation.test.ts, tests/unit/main/workflows/project-workflows.test.ts · 0091c39c2
- [x] Ein Auftrag mit neuer Session und dem Recht „Voll“ ergibt einen Befund; `autopilot.bpmn` startet in der App.
  - Prüfung: standard · Unit-Test gegen dieselbe Regel wie `localAuthority` · manual
  - Beleg: test · tests/unit/shared/workflows/validation.test.ts (Rechte einer neuen Session) · 5a6771970
  - Beleg: manuell · Lauf in der App am 23.12.2026 durch den Agenten, vom Nutzer beauftragt, nicht durch einen Menschen: `autopilot.bpmn` startete und lief bis in den eigenen Worktree; die Schritte danach nicht geprüft
- [x] Gültige Zusammenführungen paralleler Wege bleiben ohne Befund.
  - Prüfung: standard · Unit-Test · manual
  - Beleg: test · tests/unit/shared/workflows/validation.test.ts (gültige Wege ohne Befund) · 0091c39c2

## Comments

22.12.2026 · Alle drei Fälle beim Bau des Wertstroms gefunden. `autopilot.bpmn` beginnt zwei Aufträge mit `/`.

- 2026-12-23: gebaut in [PR 335](https://github.com/MichaelKayos/Minimap/pull/335), CI grün auf 0091c39c2. Offen: `autopilot.bpmn` ist in der App nicht gestartet (Kriterium 3). Befund und Startplan nach der Regel der App belegen `validation.test.ts` und `project-workflows.test.ts`.

- 2026-12-23: Offener Punkt nachgeholt, mit Ollama (gemma3) in der App, geprüft vom Agenten im Auftrag des Nutzers, nicht von einem Menschen. CI grün auf 5a6771970. Nicht gezeigt: Claude Code und der Chat von Codex.
