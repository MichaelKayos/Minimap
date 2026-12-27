---
stage: verify
---

# 07: Speicherplatz und Sicherungen vorab prüfen

**What to build:** Platzbedarf für Kopien, Zwischenstände und lokale Sicherungen ermitteln und alte Fassungen schützen.

**Type:** task

**Blocked by:** 02, 04

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Vor dem ersten Schreiben werden Ziel- und Sicherungsvolume auch bei gemeinsamem Speicher geprüft. Platzmangel hält den Lauf an.
- [x] Vor jedem Ersetzen oder Entfernen ist der alte Inhalt außerhalb des Projekts wiederherstellbar. Ein Fehler der Sicherung lässt das Original unverändert.
- [x] Sieben Tage und ein konfigurierbares Budget mit Vorgabe 2 GB sind mit Testuhr geprüft. Vor vorzeitigem Verwerfen wird gewarnt. Unbeaufsichtigt wartet der Vorgang.

## Comments

21.12.2026 · Welle 3. Gebaut in 4668b98a9, 4673600e1. Gemeinsame Prüfung in [Ticket 12](12-importreise.md#comments).

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Das Budget verkleinern. Der Auftrag wartet mit einem Hinweis, bevor eine benötigte Sicherung vorzeitig verworfen würde. Eine automatische vorzeitige Löschung gibt es nicht.
