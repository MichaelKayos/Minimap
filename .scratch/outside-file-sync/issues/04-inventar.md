---
stage: verify
---

# 04: Ordner schrittweise einlesen und filtern

**What to build:** Aus mehreren Quellen einen abbrechbaren Importplan mit relativen Zielpfaden erstellen.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Ordner mit Wurzel oder nur Inhalt ergeben die dokumentierten Zielpfade. Leere Unterordner und einzelne Dateien sind abgedeckt.
- [x] Tests zeigen konfigurierbare Standardausschlüsse und Ein- und Ausschlussmuster auch in Unterordnern. Links und Junctions werden ohne Traversierung gemeldet.
- [x] Sensible Dateien beginnen abgewählt und benötigen eine bewusste Auswahl. Lesefehler ergeben einen unvollständigen Bestand. Ein großer Baum liefert Teilergebnisse vor Abschluss.

## Comments

21.12.2026 · Welle 2. Gebaut in a182433d0. Gemeinsame Prüfung in [Ticket 12](12-importreise.md#comments).

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Ein Verzeichnis mit Lesefehlern und versteckten Dateien prüfen.
