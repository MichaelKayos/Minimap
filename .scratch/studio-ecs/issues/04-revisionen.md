---
stage: verify
---

# 04: Änderungen und Varianten speichern

**What to build:** Ein Bearbeitungsbefehl trägt die erwartete Revision. Zusammenhängende Änderungen ergeben eine neue Fassung mit Herkunft und nachvollziehbarem Unterschied.

**Type:** task

**Plan:** [Entscheidungen D3, D4, D10, D16](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 01, 02

**Status:** ready-for-agent

## Umsetzungsschnitt

Im Hauptprozess den aktuellen Stand vor der Änderung vergleichen. Neue Fassung erst nach vollständiger Validierung sichtbar machen. Befehle mit alter Basis liefern einen Konflikt, nie still überschreiben. In einer temporären Umgebung Neustart und Fehlerfall nachstellen. Für die lokale Vorschau in 24 zwei Beiträge mit gleicher Ziel-ID und Basis auswerten. Nach Übernahme des ersten muss der zweite als veraltet abgewiesen werden. Kein Netzwerk.

## Abnahmekriterien

- [x] Zwei lokale Beiträge für dasselbe Ziel auf derselben Basis liefern einmal Erfolg und einmal Konflikt mit Vergleich. Ein unvollständiger Schreibvorgang beschädigt die Ausgangsfassung nicht.
  - Prüfung: critical · Die zweite Änderung liefert den Konflikt mit beiden Ständen · manual
  - Beleg: test · ecs-revisions.test.ts und product-model.test.ts prüfen zwei gleichzeitige Beiträge, die alte Grundlage und einen Schreibfehler. · be7dac10f
- [x] Rückgängig und Wiederholen stellen Knoten, Verbindungen und Auswahl wieder her. Eine erneute Bearbeitung nach Rücknahme bildet einen eigenen Zweig.
  - Prüfung: critical · Rücknahme stellt die ursprünglichen IDs wieder her · manual
  - Beleg: test · Rücknahme und Wiederholung stellen Graph und Auswahl wieder her. Auch bei gleichem Kopf bleibt eine überholte Dateiversion ungültig. · be7dac10f
- [x] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Speichertest mit zwei Schreibern, Fehler vor Abschluss und Neustart · manual
  - Beleg: test · Der Neustart in einer temporären Umgebung liest beide Zweige. Die lokale Auswahl bleibt im Bearbeitungskontext. · be7dac10f

## Comments

21.12.2026 · [CI auf be7dac10f bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50858105796), einschließlich Linux-E2E, Coverage und fallow. [Prüfprotokoll mit Nachläufen](../../studio-ecs/research/umsetzung-292.md). Lokaler Gesamtcheck auf 3bd48d156 mit „EnvironmentView.worktree-diff.test.ts · Test timed out in 5000ms“, einzeln 14/14 bestanden. Windows-E2E auf 0e508a790 mit „ticket-weiterschieben · locator.click: Timeout 30000ms exceeded“, Datei erneut 3/3 bestanden. Keine Zeitgrenze geändert. Im ersten CI-Lauf meldete studio-vergleich.e2e.mjs „Expected: focused, Received: inactive“. Die Wiederholung der betroffenen CI-Gruppen auf demselben Commit bestand. Die persönliche Abnahme bleibt offen.

21.12.2026 · [CI für 37a306aed bestanden](https://github.com/MichaelKayos/Minimap/actions/runs/50801758417), einschließlich Linux-E2E und Coverage. Sechs Fälle in ecs-revisions.test.ts bestanden. Zwei Schreiber, veraltete Grundlage nach Rücknahme, Schreibfehler und Wiederanlauf in temporären Ordnern geprüft. Auswahl und Rücknahmestapel sind nur im Bearbeitungskontext verfügbar. Nach der Vereinfachung der Monitoransicht und der Prüfungen im Hauptprozess meldet das Qualitätsaudit gegen 18fc0a716 keine Befunde. Der lokale Gesamtcheck konnte wegen des Speicherbudgets noch nicht starten. Bis zur lokalen Prüfung in Arbeit.

21.12.2026 · Übergabe an den Autopilot. Konflikt und Wiederanlauf mit temporärer Ablage.
