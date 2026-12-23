# 42: Vollständigkeit der vier Zugänge sichern

**What to build:** Studio, Erweiterungs-Host, CLI und MCP durchlaufen dieselben fachlichen Szenarien einschließlich Eintragsindex, Varianten, Registrierungen und Simulation.

**Type:** task

**Plan:** [Entscheidungen D6, D12, D13](../spec.md#bedienung) · [Arbeitsvertrag und PR-Abgleich](../specs/autopilot.md) · [Prüfwege](../../projektkarte/prototype/projektkarte/README.md) · [App, Kern und Plugins](../../architecture/specs/plugin-app-core.md)

**Blocked by:** 34, 35, 38, 39, 41

**Status:** ready-for-agent

## Umsetzungsschnitt

Aus dem Register alle zum Prüfzeitpunkt verfügbaren Operationen aufzählen und dieselben fachlichen Szenarien über die vier Eingänge ausführen. Unterschiede der Transporthülle normalisieren, fachliche Ergebnisse und Fehlergründe exakt vergleichen.

Nach testarchitektur/95 über 34 die Paritätsmatrix zusätzlich mit einem Hostwechsel und zwei Projektordnern ausführen. Ablehnung, unbekannter Ausgang und unberechtigter Zugriff dürfen auf keinem Weg zu einer zweiten Aktion führen.

## Abnahmekriterien

- [ ] Für dieselbe Identität und Ausgangslage sind Werte, Ereignisse und Fehlergründe gleich. Abweichende Freigaben werden getrennt geprüft.
  - Prüfung: critical · Identische Eingabe führt zu demselben Ergebnis oder Fehlergrund · manual
- [ ] Die CI erkennt neue Operationen ohne Adapter oder negative Vertragsprüfung. Eine nachträglich registrierte Paketoperation wird automatisch einbezogen. Wiederholung eines Auftrags nach Verbindungsverlust erzeugt keine Doppelwirkung.
  - Prüfung: critical · Nach Verbindungsabbruch entsteht keine zweite Wirkung · manual
- [ ] Der folgende Prüfweg ist mit Stand, Ergebnis und verbleibenden Grenzen dokumentiert.
  - Prüfung: review · Matrix über alle Operationen mit fehlender Berechtigung, veralteter Revision und unbekannter Fassung · manual

## Comments

21.12.2026 · Übergabe an den Autopilot. Paritätsmatrix je Operation und Adapter.
