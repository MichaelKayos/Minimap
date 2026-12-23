---
stage: verify
---

# 08: Simulation und Ereignisspur

**What to build:** Ein isolierter Lauf interpretiert eine feste Modellfassung mit Testdaten. Die Spur liefert Start, Schritt, Wartegrund, Antwort, Ergebnis und Abbruch.

**Type:** task

**Plan:** [Entscheidungen D4, D10, D11](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 03, 04

**Status:** ready-for-agent

## Umsetzungsschnitt

Die Simulation liest nur die feste Definition und Testeingaben. Virtuelle Uhr, feste Reihenfolge bei Gleichstand und begrenzte Schritte verwenden. Eingabe ist eine geordnete Testfolge mit Ereignisname, Zeit und Nutzdaten. Der Adapter zu echten Meldungen folgt in 05 und 18. Kein produktiver EventSink, Provider oder Dateischreiber. Bestehende Workflow-Engine unter src/shared/workflows/engine nutzen.

## Abnahmekriterien

- [x] Einzelschritt, Pause, Fortsetzen und Neustart ergeben bei gleicher Eingabe dieselbe Reihenfolge. Eine Bestätigung setzt genau den wartenden Schritt fort.
  - Prüfung: critical · Nach der zweiten Antwort gibt es keine weitere Folgeaktion · manual
  - Beleg: test · ecs-simulation.test.ts prüft Pause, Neustart, feste Reihenfolge und die einmalige Antwort auf die aktive Frage. · be7dac10f
- [x] Zyklen, Dauer und Schrittzahl sind begrenzt. Testadapter protokollieren null echte Session-, Git-, Netzwerk- und Dateiaktionen.
  - Prüfung: critical · Der Testlauf protokolliert null Außenwirkungen · manual
  - Beleg: test · Eine Endlosschleife erreicht die Schranke. Weder Abbruch noch Ablehnung lösen eine externe Aktion aus. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Deterministische Spur mit verweigerter Freigabe, doppelter Antwort und abgebrochener Schleife · manual
  - Beleg: test · ecs-simulation.test.ts und ecs-graph.test.ts verwenden die bestehende Workflow-Engine mit virtueller Zeit und festem Eingang. Die produktive Zustellung bleibt getrennt. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · 7d45ab726 · Die Simulation nutzt die Workflow-Engine mit virtueller Zeit und begrenzten Schritten. Ereignisse stammen aus der Testfolge.

21.12.2026 · Übergabe an den Autopilot. Virtuelle Uhr und isolierte Spur ohne produktiven Bus.
