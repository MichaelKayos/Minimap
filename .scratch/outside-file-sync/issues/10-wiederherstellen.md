---
stage: verify
---

# 10: Import fortsetzen oder rückgängig machen

**What to build:** Unterbrochene Läufe erkennen und abgeschlossene Änderungen dateiweise zurücknehmen.

**Type:** task

**Blocked by:** 09

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Tests simulieren Abbruch und Neustart vor und nach dem Dateiersatz. Fortsetzen prüft die Quelle neu und kopiert fertige Dateien nicht doppelt.
- [x] Rückgängig entfernt nur unveränderte Neuzugänge und stellt überschriebene Dateien aus der passenden Sicherung wieder her. Fremde Dateien und spätere Bearbeitungen bleiben erhalten.
- [x] Abgelaufene Sicherungen, fehlende Quellen und teilweise Wiederherstellung sind im Bericht erkennbar. Wiederholtes Rückgängigmachen verursacht keinen weiteren Verlust.

## Comments

21.12.2026 · Welle 7. Gebaut in 6ed900a1a, dc7c541a1, 904d5a912. Gemeinsame Prüfung in [Ticket 12](12-importreise.md#comments).

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Mehrere Übernahmen derselben Datei nacheinander zurücknehmen. Eine wiederhergestellte Fassung kann wegen der neuen Dateikennung als geändert gelten. Im Zweifel bleibt sie erhalten. Ein harter Prozessabbruch kann eine temporäre Datei hinterlassen.
