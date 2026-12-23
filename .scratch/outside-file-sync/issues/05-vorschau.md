---
stage: verify
---

# 05: Auswahl und Git-Hinweise in der Vorschau zeigen

**What to build:** Den geplanten Import als virtualisierten, aufklappbaren Baum vor dem Schreiben anzeigen.

**Type:** task

**Blocked by:** 03, 04

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Einzel- und Ordnerauswahl aktualisieren Anzahl, Gesamtgröße, Konflikte und Zielpfade. Eine Sammelauswahl aktiviert sensible Dateien nicht stillschweigend.
- [x] Ignorierte, versionierte und neue Ziele sind unterscheidbar. Ohne Git bleibt der Import nutzbar. Tests vergleichen Index und Ignore-Dateien vor und nach der Vorschau.
- [x] Zielwechsel berechnet die Vorschau neu. Bei einem großen Bestand bleiben die sichtbaren Zeilen begrenzt und per Tastatur erreichbar.

## Comments

21.12.2026 · Welle 3. Gebaut in e4bb36d07, 990c3967e, f2f4dd7cb. Gemeinsame Prüfung in [Ticket 12](12-importreise.md#comments).

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Die Vorschau mit den Pfeiltasten durchlaufen und den Zielpfad ändern.
