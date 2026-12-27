---
stage: verify
---

# 16: BPMN und ECS zusammenführen

**What to build:** Die Workflow-Definition bleibt die fachliche Quelle für Start, Ende, Aufgaben, Flüsse, Bahnen und Unterprozesse. Ansichten werden aus ihr abgeleitet.

**Type:** task

**Plan:** [Entscheidungen D3, D6, D11](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 03, 09

**Status:** ready-for-agent

## Umsetzungsschnitt

Die vorhandene WorkflowDefinition aus src/shared/workflows/model.ts auf stabile Bezüge abbilden. Die zehn Bereiche sind eine Navigationshilfe. Die 56 Nummern sind ein Prüfbestand und keine feste Liste produktiver Funktionen. Nicht verfügbare Operationen bleiben sichtbar gesperrt.

## Abnahmekriterien

- [x] Die Auswahl im ECS öffnet in beiden Richtungen denselben BPMN-Knoten mit Fassung und Pfad. Einmalige IDs bleiben bei Umbenennung erhalten.
  - Prüfung: standard · Öffnen im Teilprozess bewahrt die Knotenkennung · studio
  - Beleg: test · ecs-workflow.test.ts unterscheidet gleichnamige Elemente nach Definition, Fassung, Pfad und Kennung. · be7dac10f
- [x] Die 56 Ticketbezüge aus dem Prototyp werden auf fachliche Konzepte abgebildet. Nicht umgesetzte Fähigkeiten zeigen ihren Planungsstand und lösen keine Operation aus.
  - Prüfung: standard · Jede der zehn Gruppen hat Quelle und belegten Umfang · studio
  - Beleg: test · ecs-workflow.test.ts ordnet alle 56 Bezüge aus fixtures/studio/workflow-concepts.json genau einmal den zehn Bereichen zu. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Abgleich der zehn Bereiche mit der aktuellen Workflow-Spezifikation und Import zweier Modelle mit gleichen Knotennamen · studio
  - Beleg: test · WorkflowModel.test.ts und Live-App öffnen das Beispiel im eingebetteten BPMN-Editor. Die Prüfdatei ist keine Quelle für Produktionsoperationen. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · be860c657 · BPMN-Definitionen bleiben die Quelle. Die 56 Bezüge sind ein Prüfbestand unter fixtures/studio. In der Live-App öffnete sich der eingebettete BPMN-Editor mit Beispiel.

21.12.2026 · Übergabe an den Autopilot. BPMN-Modell ist im Zielzweig vorhanden.
