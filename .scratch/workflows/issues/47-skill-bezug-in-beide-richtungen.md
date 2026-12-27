# 47: Skill-Bezug in beide Richtungen

**What to build:** Ein Schritt wählt seinen Skill aus `.claude/skills/` und `.agents/skills/` mit Beschreibung und Existenzprüfung und kann auf einen Abschnitt der `SKILL.md` verweisen. Der Editor zeigt, wenn sich ein Skill seit der Version des Workflows geändert hat. Ein Projekt-Skill lässt sich als Workflow-Entwurf importieren (Gegenrichtung zu „Workflows als Skills“, ADR 0035).

**Type:** task

**Blocked by:** 29

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E11 · Befunde F13 · Einstieg `inspector/WorkflowPrompt.vue` (Datalist), Skill-Lesen über `src/main/ports/environment-files.ts`, Plan [workflows-als-skills](../specs/workflows-als-skills.md)

## Abnahmekriterien

- [ ] Die Skill-Auswahl zeigt Name und `description` aus dem Frontmatter; ein unbekannter Skill ist ein Befund.
  - Prüfung: standard · Komponententest mit Fake-Skills · manual
- [ ] Ein Schritt kann auf eine Überschrift der `SKILL.md` verweisen; der Inspektor zeigt den Abschnitt gekürzt.
  - Prüfung: standard · Komponententest · manual
- [ ] Hat sich die `SKILL.md` seit der veröffentlichten Version geändert (Fingerabdruck), zeigt der Schritt „Skill geändert“.
  - Prüfung: standard · Unit-Test · manual
- [ ] „Skill als Workflow importieren“ legt einen Entwurf an: Überschriften und nummerierte Schritte werden zu Aufgaben, Befehle in Codeblöcken zu Serviceschritten; nichts wird ohne Bestätigung gespeichert.
  - Prüfung: review · Unit-Test mit drei Skills dieses Repos · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E11). Offen vor dem Bau: Wie weit der Import geht (nur Gerüst oder auch Verzweigungen); ob ein Workflow-Skill (ADR 0035) und ein importierter Workflow sich gegenseitig kennen. Prüftiefen sind Vorschläge.
