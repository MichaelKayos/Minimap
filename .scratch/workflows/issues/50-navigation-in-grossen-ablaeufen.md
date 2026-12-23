# 50: Navigation in großen Abläufen

**What to build:** In großen Workflows führen Pfeiltasten entlang der Kanten, eine Suche springt zu einem Knoten, „?“ zeigt die Kürzel. Das Auto-Layout hält parallele Blöcke zusammen und führt Rückkanten um Blöcke herum, ohne Beschriftungen zu kreuzen; ab etwa 15 Knoten gibt es eine Übersichtskarte.

**Type:** task

**Blocked by:** 37

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E14 · Befunde F32, F21, F14 · Einstieg `WorkflowCanvas.vue`, `src/renderer/src/workflows/layout.ts`, `graph.ts`

## Abnahmekriterien

- [ ] Pfeil rechts und links folgen ausgehenden und eingehenden Kanten; bei mehreren Wegen wählt Pfeil hoch und runter; der Fokus bleibt sichtbar.
  - Prüfung: standard · Komponententest der Tastatur · manual
- [ ] Strg/Cmd+F sucht Knoten nach Name und springt zum Treffer.
  - Prüfung: standard · Komponententest · manual
- [ ] „?“ zeigt die Kürzel des Editors aus dem Katalog.
  - Prüfung: standard · Komponententest · manual
- [ ] Das Auto-Layout legt Rückkanten außen um den Block und keine Kante durch eine Beschriftung.
  - Prüfung: review · Unit-Test des Layouts mit den Skill-Workflows des Clickdummys als Fixtures · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E14). Offen vor dem Bau: Ob die Übersichtskarte hier oder später kommt. Prüftiefen sind Vorschläge.
