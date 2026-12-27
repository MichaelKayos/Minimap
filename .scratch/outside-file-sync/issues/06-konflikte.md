---
stage: verify
---

# 06: Namenskonflikte vor dem Schreiben lösen

**What to build:** Kollisionen mit dem Ziel und zwischen mehreren Quellen auflösen.

**Type:** task

**Blocked by:** 05, 02

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Überschreiben, Überspringen und Beide behalten funktionieren einzeln und für alle geeigneten Konflikte. Abbrechen beendet die Planung ohne Schreibzugriff.
- [x] Beide behalten reserviert einen freien Namen auch bei mehreren gleichen Namen und berücksichtigt die Großschreibung des Zieldateisystems. Datei gegen Ordner ersetzt keinen Teilbaum.
- [x] Lokale Änderungen erfordern eine gezielte Bestätigung. Pauschales Überschreiben und Profile umgehen den Schutz nicht. Tests decken zwischenzeitliche Zieländerungen ab.

## Comments

21.12.2026 · Welle 4. Gebaut in 305d7b63a, 6bf8b0864, edc37a102, e1c608f66. Gemeinsame Prüfung in [Ticket 12](12-importreise.md#comments).

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Bei zwei gleichnamigen Quellen „Beide behalten“ wählen und den Import wiederholen.
