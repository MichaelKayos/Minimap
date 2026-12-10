---
stage: build
---

# 05: Vorlagen für den Autopilot

**What to build:** Zwei neue Einstiege für Session-Vorlagen, `auto-ticket` und `auto-bug-ticket`, mit den eingebauten Vorlagen „Automatisch umsetzen“ und „Bug automatisch beheben“; für dieses Repo eine Vorlage, die `/implement-ticket` aufruft.

**Type:** task

**Status:** ready-for-agent

Plan: [spec.md](../spec.md), Q5, Q6, Q7, Q25, Q26.

## Abnahmekriterien

- [ ] Einstiege `auto-ticket` (Typ `task`) und `auto-bug-ticket` (Typ `bug`) im Vorlagenformat und im Reiter „Vorlagen“ von „Workflow konfigurieren“; in `docs/agents/issue-tracker.md` nicht mehr als geplant markiert (Q25).
- [ ] Eingebaute Vorlage „Automatisch umsetzen“ in Deutsch und Englisch: im Worktree arbeiten, Subagents, Check, Ticket in die Prüfspalte; feste Antworten statt Rückfragen (Basis `HEAD`, Ergebnis bleibt auf dem Branch, kein Merge); fragen nur bei echter Unklarheit (Q5, Q6, Q7).
- [ ] Eingebaute Vorlage „Bug automatisch beheben“: zuerst nachstellen und ein roter Test, dann beheben (Q25).
- [ ] Ist der Check am Ende rot, lassen beide Vorlagen das Ticket in der Zielspalte und schreiben die Ausgabe unter `## Comments` (Q7).
- [ ] `.minimap/templates/automatisch-umsetzen.md` dieses Repos ersetzt „Automatisch umsetzen“ durch `/implement-ticket {{file}}` mit denselben festen Antworten (Q5).
- [ ] Unit-Tests für die neuen Einstiege und die Standardwahl.

## Comments

**2026-12-10, umgesetzt (Orchestrator mit Subagents), zur Prüfung:** Commits `5261776d`, `e413347f`, `12741701`, `df39b357`, `445aefe3`, `b6fd89c9`, `a8092677`, `b5204f45`, `89af8e98`, `bce5431a`, `9a4a2519` auf `worktree-always-on-agents-spec`.

- **Einstiege** `auto-ticket`/`auto-bug-ticket` stehen am Ende von `templateEntries`; im Reiter „Vorlagen“ heißen sie „Autopilot: Ticket“/„Autopilot: Bug-Ticket“. `ticketEntry` liefert sie nie.
- **Eingebaute Vorlagen** `automatisch-umsetzen` und `bug-automatisch-beheben` (de/en), Standard ihres Einstiegs, ohne `target`, ohne Skill-Präfix (ein Skill könnte einen unbeaufsichtigten Lauf mit Rückfragen anhalten; vom Nutzer bestätigt).
- **Repo-Vorlage** `.minimap/templates/automatisch-umsetzen.md` (gleiche ID wie die eingebaute, damit das Anlegen der Vorgaben sie nie verdrängt; vom Nutzer entschieden): `/implement-ticket {{file}}` mit festen Antworten, `npm install` zuerst.
- **Abweichung vom Plan, vom Nutzer übernommen:** Die Texte `prompt`, `featurePrompt`, `boardPrompt` aus `workflow.json` bleiben in Gebrauch, solange keine Datei `ticket`, `new-ticket`, `new-feature` oder `feature-session` anbietet (`adoptsConfigPrompts`); vorher genügte irgendeine Datei. Festgehalten in `.scratch/session-templates/spec.md` und `docs/agents/issue-tracker.md`. Die Frage beim ersten Speichern im Reiter „Vorlagen“ erscheint weiter nur ohne jede Datei, in diesem Repo also nicht mehr.

Prüfungen:
- `npm run check`: bricht bei ESLint ab, nur an den 3 Fehlern in `.claude/skills/design-system-audit/snapshot.js`, die schon vor dem Ticket bestanden (Baseline gleich). Die Schritte danach einzeln:
  - `npm test`: 518 Dateien, 5841 bestanden, 29 übersprungen. Der erste Lauf endete mit Exit 1 ohne fehlgeschlagenen Test (Flake), der zweite grün.
  - `npm run build`, `npm run budget`, `npm run quality`: Exit 0.
- `npm run quality:change -- --base 0455f6c6`: keine neuen Befunde in 24 Dateien.
- E2E (fake): 146 von 146 bestanden.
- Review (Opus): kein P0; P1 (Repo-Vorlage beim Anlegen verdrängt) und P2-Befunde behoben, P2 „je Prompt statt als Ganzes“ als Regel festgehalten.

Von Hand prüfen: Reiter „Vorlagen“ zeigt die zwei neuen Einstiege und die Repo-Vorlage als Standard für „Autopilot: Ticket“.

**2026-12-10, Nachtrag (Q38):** Die eingebauten Vorlagen arbeiten jetzt in sechs Schritten (planen, Teile parallel mit schnellen Prüfungen, volle Prüfungen einmal am Ende, paralleles Review, Verbessern, volle Prüfungen erneut) und richten Subagents und schwere Läufe nach freiem Speicher und Kernen; die Repo-Vorlage verweist auf das Ressourcenbudget in `CLAUDE.md`. Commits `2be8ab1a`, `58b51e81`, `75a56fd6`. `npm test`: 518 Dateien, 5842 bestanden, 29 übersprungen; `quality:change -- --base 0455f6c6`: keine neuen Befunde. E2E nicht erneut gelaufen (nur Vorlagentexte und Tests geändert).

**2026-12-10, auf PR #20 zurück nach Build:** Die Umsetzung liegt nur auf dem Branch `worktree-always-on-agents-spec` und ist nicht Teil dieses PRs; die Kriterien gelten hier noch nicht.
