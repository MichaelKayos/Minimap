# 48: Versionen mit Notiz, Autor und markiertem Diff

**What to build:** Jede veröffentlichte Version trägt Datum, Autor und eine Änderungsnotiz; die Versionsliste markiert die veröffentlichte. Der Vergleich markiert geänderte Knoten auf der Fläche, und jede Version nennt die Läufe, die mit ihr gestartet wurden.

**Type:** task

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E12 · Befunde F20 · Einstieg `WorkflowComparison.vue`, `WorkflowVersionPicker.vue`, Veröffentlichen in `use-workflow-library.ts`

## Abnahmekriterien

- [ ] Veröffentlichen fragt eine Notiz ab (leer erlaubt) und speichert Datum und Autor (Git-Name, sonst Systemname).
  - Prüfung: standard · Komponententest · manual
- [ ] Die Versionsliste zeigt Version, Datum, Autor, Notiz und „veröffentlicht“ an genau einer Version.
  - Prüfung: standard · Komponententest · manual
- [ ] Der Vergleich hebt hinzugefügte, entfernte und geänderte Knoten auf der Fläche hervor, mit Wort und nicht nur Farbe.
  - Prüfung: standard · Komponententest · manual
- [ ] Eine Version nennt die Zahl ihrer Läufe und führt zum Verlauf, gefiltert auf sie.
  - Prüfung: standard · Komponententest · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E12). Offen vor dem Bau: Woher der Autor kommt, wenn kein Git-Name gesetzt ist. Prüftiefen sind Vorschläge.
