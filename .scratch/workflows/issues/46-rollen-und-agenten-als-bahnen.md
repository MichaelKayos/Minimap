# 46: Rollen und Agenten als Bahnen, Modelle je Anbieter

**What to build:** Bahnen stehen für Rollen (Researcher, Implementer, Reviewer, Mensch …) mit vorgeschlagenem Agenten; ein Schritt in einer Bahn übernimmt den Agenten, kann ihn aber überschreiben. Verfügbarkeit steht als Wort. Die Modellwahl kommt aus dem Katalog des Anbieters des Agenten, nicht aus einer festen Liste.

**Type:** task

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E10 · Befunde F22, F30 · Einstieg `model.ts` (`laneSchema.suggestedAgentId` gibt es), `inspector/WorkflowTask.vue`, Agentenkatalog

## Abnahmekriterien

- [ ] Bahnen lassen sich anlegen, benennen und mit einem vorgeschlagenen Agenten belegen; Schritte darin zeigen den Agenten der Bahn, solange sie ihn nicht überschreiben.
  - Prüfung: standard · Komponententest · manual
- [ ] Überall stehen lesbare Agentennamen, nie rohe IDs wie `agent:researcher`.
  - Prüfung: standard · Komponententest von Inspektor und Startdialog · manual
- [ ] Die Modellwahl listet die Modelle des Anbieters des gewählten Agenten (Claude, Codex, Gemini, Ollama …) und „Vorgabe“.
  - Prüfung: standard · Komponententest mit zwei Anbietern · manual
- [ ] Ein belegter Agent steht mit dem Wort „belegt“ neben dem Namen.
  - Prüfung: standard · Komponententest · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E10). Offen vor dem Bau: keine. Prüftiefen sind Vorschläge.
