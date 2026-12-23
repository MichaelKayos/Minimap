# 49: Bibliothek für viele Workflows

**What to build:** Die Bibliothek gruppiert oder filtert nach Quelle (Projekt-Skills, eigene, Vorlagen), zeigt je Eintrag eine Beschreibung und den letzten Lauf als Wort und zählt in einer Einheit. Eine Definition ohne Lauf trägt keine Statusfarbe.

**Type:** task

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E13 · Befunde F19, F16 · Einstieg `WorkflowLibrary.vue`, `WorkflowCard.vue`, `src/renderer/src/workflows/library.ts`

## Abnahmekriterien

- [ ] Einträge lassen sich nach Quelle filtern; die Wahl bleibt je Projekt erhalten.
  - Prüfung: standard · Komponententest · manual
- [ ] Jede Karte zeigt Beschreibung (eine Zeile, gekürzt) und den letzten Lauf als Wort mit Alter („Zuletzt abgeschlossen · 2 Tg.“); ohne Lauf keine Statusfarbe.
  - Prüfung: standard · Komponententest · manual
- [ ] Karte, Vergleich und Versionen zählen dieselbe Einheit (Aufgaben).
  - Prüfung: standard · Komponententest · manual
- [ ] Mit 50 Einträgen bleibt die Bibliothek ohne Ruckeln bedienbar.
  - Prüfung: review · `npm run live` mit 50 Fake-Workflows · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E13). Offen vor dem Bau: Woran Minimap die Quelle „Projekt-Skill“ erkennt (Marker aus 47 oder Ordner). Prüftiefen sind Vorschläge.
