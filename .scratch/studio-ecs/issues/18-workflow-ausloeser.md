# 18: Workflow-Auslöser und Wartepunkte

**What to build:** Startbedingungen und wartende Aufgaben nutzen den Ereigniskatalog. Bedingungen werden auf einer freigegebenen Definition ausgewertet.

**Type:** task

**Plan:** [Entscheidungen D6, D11, D12](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md) · [App, Kern und Plugins](../../architecture/specs/plugin-app-core.md)

**Blocked by:** 05, 17

**Status:** needs-info

## Umsetzungsschnitt

Bestehende Quellen in src/main/workflows/triggers um die Modellbezüge ergänzen. Ereignisse mit eigener Herkunft nicht erneut auslösen. Keine automatische Aktivierung beim Öffnen. Prüfen mit virtueller Zeit und doppelter Antwort.

Die Anbindung setzt die über 05 abgesicherte Auswahl aus workflows/59–61 voraus. Proben mit zwei Umgebungen und einem gültigen Treffer auf der zweiten Journalseite wiederholen.

## Abnahmekriterien

- [ ] Ticket-, Datei-, Git-, Zeit- und Abschlussauslöser bleiben bis zur lokalen Freigabe aus. Ein Zyklus erzeugt keine Startkaskade.
  - Prüfung: critical · Öffnen und Wiedergabe erzeugen keinen Lauf · manual
- [ ] Eine passende Antwort führt einen wartenden Zweig genau einmal fort. Unabhängige Zweige bleiben ausführbar. Ein verpasster Zeitpunkt folgt der gewählten Nachholregel.
  - Prüfung: critical · Eine zweite Antwort bleibt ohne Wirkung · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Test mit Ereignisduplikat, verpasstem Termin, Neustart und entzogenem Recht · manual

## Comments

22.12.2026 · Das Workflow-Modell zeigt Auslöser, Nachholregel und Wartepunkte am jeweiligen Diagrammknoten. Die Vorschau aktiviert keinen Ablauf. Produktive Freigabe und Wiederaufnahme bleiben beim Workflow-Dienst. [Prüfweg und Grenzen](../research/integration-292.md).

21.12.2026 · Quellstand zu architecture/128 und /129 bestätigt. Die Gegenproben A4–A7 zu Herkunft, Laufkennung und Journal bestehen auf 3bd48d156. Der Adapter für freigegebene ECS-Ereignisse aus 05 bleibt Voraussetzung.

21.12.2026 · Zurückgestellt. #288 muss Laufereignisse und Auslöser 128/129 liefern. Kollidierende IDs zuerst zuordnen.
