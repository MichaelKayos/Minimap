---
stage: verify
---

# 17: Workflow-Varianten und Veröffentlichung

**What to build:** Eine ECS-Änderung erzeugt einen bearbeitbaren Workflow-Entwurf mit Vergleich, Validierung und expliziter Veröffentlichung.

**Type:** task

**Plan:** [Entscheidungen D4, D7, D11](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 04, 16

**Status:** ready-for-agent

## Umsetzungsschnitt

Die bestehende Veröffentlichung unter src/main/workflows nutzen. Ein Klick zum Öffnen ist rein lesend. Hinzufügen braucht eine eigene Aktion. Bei Freigabe den validierten Stand und die Teilprozessfassungen binden. Fehlgeschlagene Validierung lässt den Entwurf erhalten.

## Abnahmekriterien

- [x] Ein ungültiger Entwurf darf gespeichert werden, aber kein regulärer Lauf startet daraus. Veröffentlichen bindet Teilprozesse und Eingabeschemata fest.
  - Prüfung: critical · Ein regulärer Start der ungültigen Variante wird abgewiesen · manual
  - Beleg: test · WorkflowModel.test.ts verhindert die Veröffentlichung einer ungültigen Variante. library.test.ts prüft die feste Bindung der veröffentlichten Aufrufe. · be7dac10f
- [x] „Öffnen“ bewahrt das Modell. Hinzufügen und Übernehmen sind eigene rücknehmbare Aktionen mit Vorschau. Ein älterer Lauf behält seinen Stand.
  - Prüfung: critical · Die alte Ausführung behält ihre Bindung · manual
  - Beleg: test · WorkflowModel.test.ts trennt Öffnen und Veröffentlichen. ecs-workflow.test.ts nimmt eine Ergänzung zurück. Die bestehende Bibliothek verweigert geänderte veröffentlichte Fassungen. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Integration mit ungültiger Kante, alter Bindung, Variantenwechsel und veralteter Ausgangsfassung · manual
  - Beleg: test · WorkflowModel.test.ts behält den lokalen Entwurf beim Versionskonflikt. Die Prüfung benutzt einen Testadapter für die Canvas-Auswahl und die bestehende Workflow-Bibliothek für Veröffentlichung und Bindung. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · c8a248b1c · Entwürfe, Vergleich und explizite Veröffentlichung verwenden die Workflow-Schnittstelle. Ein ungespeicherter Entwurf wird beim Verlassen des Produktmodells berücksichtigt.

21.12.2026 · Übergabe an den Autopilot. Fassungsvergleich und Validierung sind definiert.
