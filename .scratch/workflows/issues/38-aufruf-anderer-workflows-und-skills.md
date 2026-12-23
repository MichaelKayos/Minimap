# 38: Aufruf anderer Workflows und Skills

**What to build:** Ein Aufrufknoten (`call`) wählt sein Ziel aus der Bibliothek und den Projekt-Skills statt aus Freitext, mit Version („zuletzt veröffentlicht“ oder fest), Zuordnung von Ein- und Ausgaben und „Öffnen“. Die Prüfung erkennt fehlende Ziele und Aufrufzyklen.

**Type:** task

**Status:** needs-triage

Plan: [Review Projekt-Skills](../prototype/workflows/review-projekt-skills.md#editor-bedarf) · E2 · Befunde F2, F17 · Einstieg `src/renderer/src/components/workflows/inspector/WorkflowTask.vue` (heute `calledWorkflowId`/`calledVersion` als Freitext), `src/shared/workflows/model.ts`, Modellprüfung

## Abnahmekriterien

- [ ] Das Ziel eines Aufrufs wird aus einer Auswahl über die veröffentlichten Workflows des Projekts gewählt; Freitext ist nicht mehr möglich, ein unbekanntes Ziel aus einer Datei bleibt lesbar und ist ein Befund.
  - Prüfung: standard · Komponententest der Auswahl, Modellprüfung mit unbekanntem Ziel · manual
- [ ] Die Version ist „zuletzt veröffentlicht“ oder eine feste Version; der Knoten zeigt Ziel und Version („→ Ticket umsetzen v2.0“).
  - Prüfung: standard · Komponententest · manual
- [ ] Eingaben des Ziels werden aus Variablen des Aufrufers belegt, Ausgaben des Ziels landen als Ausgaben des Aufrufknotens; unbelegte Pflichteingaben sind ein Befund der Prüfung.
  - Prüfung: review · Modellprüfung mit fehlender Pflichteingabe · manual
- [ ] Die Prüfung meldet direkte und indirekte Aufrufzyklen mit dem Pfad und verhindert Veröffentlichen.
  - Prüfung: standard · Unit-Test mit A→B→A · manual
- [ ] „Öffnen“ am Aufrufknoten öffnet das Ziel in der gewählten Version; zurück führt zum Aufrufer.
  - Prüfung: standard · E2E-Journey im Editor · manual

## Comments

20.12.2026 · Aus dem Review der Projekt-Skills im Workflow-Clickdummy (Editor-Bedarf E2). Offen vor dem Bau: Ob Projekt-Skills ohne Workflow aufrufbar sind (als Agentenaufgabe mit Skill) oder nur Workflows; ob ein Aufruf alternativ als Übergabe an den Autopilot laufen kann (Review, Frage 5). Prüftiefen sind Vorschläge.
