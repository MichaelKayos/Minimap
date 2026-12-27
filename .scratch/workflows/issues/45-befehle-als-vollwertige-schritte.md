# 45: Befehle als vollwertige Schritte mit Rechteprofil

**What to build:** Ein Serviceschritt mit Befehl hat Arbeitsordner (Hauptordner oder Worktree des Laufs), Umgebung, Timeout, Wege nach Exit-Code und stdout oder eine Datei als Ausgabe; keine Modellwahl. Ein Workflow oder Schritt kann „nur lesend“ sein, was der Start prüft und was keinen Worktree anlegt.

**Type:** task

**Blocked by:** 44

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E9 · Befunde F12, F34 · Einstieg `inspector/WorkflowService.vue`, `WorkflowServiceOptions.vue`, `monitor/RunPermissions.vue`, Engine

## Abnahmekriterien

- [ ] Der Inspektor eines Befehls zeigt Befehl, Arbeitsordner, Umgebung, Timeout und Ausgabe; keine Modell- oder Agentenwahl.
  - Prüfung: standard · Komponententest · manual
- [ ] Exit-Codes lassen sich auf Wege abbilden (0 und sonst als Vorgabe); stdout oder eine Datei wird zur Ausgabe nach 44.
  - Prüfung: standard · Engine-Test mit Exit 0 und 1 · manual
- [ ] Ein Workflow mit Profil „nur lesend“ fordert beim Start keine Schreibrechte an und legt keinen Worktree an; ein schreibender Schritt darin ist ein Befund.
  - Prüfung: review · Modellprüfung und Starttest · manual
- [ ] Der Knoten zeigt den Kopf des Befehls.
  - Prüfung: standard · Komponententest (mit 37) · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E9). Offen vor dem Bau: Welche Rechte das Profil „nur lesend“ genau umfasst (Dateien, Git, Netz). Prüftiefen sind Vorschläge.
