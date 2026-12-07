# 02: workflow.json nach .minimap/ verschieben

**What to build:** Minimap liest und schreibt die geteilte Workflow-Konfiguration nur noch unter `.minimap/workflow.json`; in diesem Repo wird `.scratch/workflow.json` einmal von Hand dorthin verschoben.

**Type:** task

**Status:** needs-triage

## Abnahmekriterien

- [ ] Das Board liest die geteilte Konfiguration aus `.minimap/workflow.json` (relativ zum geöffneten Ordner) und folgt Änderungen von außen wie bisher.
- [ ] „Workflow konfigurieren“ und „Im Repository speichern“ schreiben nach `.minimap/workflow.json`; `.scratch/workflow.json` wird nicht mehr gelesen.
- [ ] In diesem Repo liegt die Datei unter `.minimap/workflow.json`, `.scratch/workflow.json` ist entfernt.
- [ ] `docs/agents/issue-tracker.md` nennt den neuen Pfad.
- [ ] Tests für das Lesen und Schreiben der Repo-Konfiguration decken den neuen Pfad ab.

## Comments
