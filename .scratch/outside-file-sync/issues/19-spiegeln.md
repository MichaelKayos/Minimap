# 19: Spiegelung und Löschgrenzen absichern

**What to build:** Löschungen nur für die ausdrücklich aktivierte Spiegelung und eigene Dateien planen.

**Type:** task

**Blocked by:** 18

**Status:** needs-triage

[Ausbaustufe 2.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [ ] Ein vollständiger Vergleich entfernt nur unveränderte, dieser Verbindung zugeordnete Dateien nach Sicherung. Lokal geänderte, fremde und ausgefilterte Dateien bleiben geschützt.
- [ ] Mehr als 20 Prozent oder mehr als 100 Dateien halten die automatische Spiegelung vor dem Schreiben an. Tests prüfen beide Grenzen einschließlich Gleichheit und aufgeteilte Ereignisse.
- [ ] Die Bestätigung gilt nur für die gezeigte Liste. Bei Ausfall oder unvollständigem Bestand wird nichts entfernt. Rücknahme und eindeutige Umbenennungen sind für beide Strategien geprüft.

## Comments
