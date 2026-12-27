# 21: Kontrollfluss und Laufgrenzen abbilden

**What to build:** Die ECS-Darstellung nutzt Entscheidungen der Workflow-Engine für Gateways, Parallelität, Listen, Schleifen und Aufrufaktivitäten.

**Type:** task

**Plan:** [Entscheidungen D4, D11](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md)

**Blocked by:** 08, 19, 20

**Status:** ready-for-agent

## Umsetzungsschnitt

Status und Grenzen aus src/shared/workflows/engine übernehmen. Einen Testablauf mit zwei Zweigen, Join, begrenzter Liste und Rücksprung abspielen. Keine zusätzliche Ausführungslogik im Renderer.

## Abnahmekriterien

- [ ] Zwei parallele Zweige vereinigen sich erst nach beiden Ergebnissen. Ein Unterprozess zeigt Rückweg, gebundene Version und Ergebnis im Elternlauf.
  - Prüfung: critical · Ein Zweig allein schließt die Parallelphase nicht · manual
- [ ] Schritt-, Zeit-, Kosten- und Wiederholungsgrenzen zeigen ihre Ursache. Unbekannter Verbrauch bleibt als unbekannt sichtbar.
  - Prüfung: critical · Jede Grenze meldet ihren Auslöser · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Integration mit parallelem Review, Schleifenlimit und nicht auflösbarem Teilprozess · manual

## Comments

21.12.2026 · Übergabe an den Autopilot. Nur Projektion vorhandener Engine-Zustände.
