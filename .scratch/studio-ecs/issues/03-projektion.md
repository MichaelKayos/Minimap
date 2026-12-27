---
stage: verify
---

# 03: Sicht aus Fachquellen aufbauen

**What to build:** Eine Quelle liefert Anfangsstand und Änderungen für eine Umgebung. Die abfragbare ECS-Sicht kombiniert Komponenten nach Identität und respektiert die Sichtrechte des Aufrufers.

**Type:** task

**Plan:** [Entscheidungen D2, D6, D11](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 02

**Status:** ready-for-agent

## Umsetzungsschnitt

Die Lesesicht akzeptiert je Quelle einen Stand und nachfolgende Änderungen mit monotoner Quellrevision. Bei einer Lücke neu lesen. Sichtrechte bereits vor dem Auflösen von Beziehungen anwenden. Mit Ticket- und Studio-Testquellen prüfen.

## Abnahmekriterien

- [x] Anfangsstand plus Änderungen ergibt dieselben Treffer wie ein Neuaufbau. Änderungen zwischen Lesen und Abonnieren gehen nicht verloren.
  - Prüfung: critical · Neustart und laufende Aktualisierung liefern dieselbe ID-Menge · manual
  - Beleg: test · ecs-projection.test.ts vergleicht den Neuaufbau mit der fortgeschriebenen Sicht und prüft Änderungen während des Lesens. · be7dac10f
- [x] Eine private Quelle bleibt auch über verschachtelte Verweise verborgen. Beim Schließen der Umgebung enden die Abos.
  - Prüfung: critical · Nach dem Schließen ist die Zahl aktiver Abos null · manual
  - Beleg: test · Bei Rechteentzug bleiben verschachtelte private Ziele verborgen. Nach dem Schließen sind keine Testabos mehr aktiv. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Konformitätstest mit zwei Quellen, vertauschten Meldungen, Lücke und Rechteentzug · manual
  - Beleg: test · Zwei Testquellen liefern Meldungen auch vertauscht und mit Lücke. Die Nachprüfung deckt fortlaufende Meldungen und einen synchronen Entzug beim Anmelden ab. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · [CI für 37a306aed bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50801758417), einschließlich Linux-E2E und Coverage. 11 Fälle in ecs-projection.test.ts bestanden. Die Lesesicht hält Änderungen während des Lesens fest, verwirft veraltete Antworten bei Rechteentzug und begrenzt das Nachlesen bei wiederholten Lücken. Zwei Testquellen, keine produktive Anbindung. Nach der Vereinfachung der Monitoransicht und der Prüfungen im Hauptprozess meldet das Qualitätsaudit gegen 18fc0a716 keine Befunde. Der lokale Gesamtcheck konnte wegen des Speicherbudgets noch nicht starten. Bis zur lokalen Prüfung in Arbeit.

21.12.2026 · Übergabe an den Autopilot. Startstand und Lücken per Testquelle prüfbar.
