---
stage: verify
---

# 11: Importprofile speichern und anwenden

**What to build:** Wiederverwendbare Vorlagen für eine oder alle Umgebungen anbieten.

**Type:** task

**Blocked by:** 06

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Erstellen, Ändern, Anwenden und Löschen funktionieren unabhängig von einer Verbindung. Ein lokales Profil bleibt auf seine Umgebung begrenzt.
- [x] Projektrelatives Ziel, Filter, Ordnerstruktur und Konfliktstrategie überstehen einen Neustart. Im zweiten Projekt wird das Ziel dort neu aufgelöst.
- [x] Tests zeigen, dass ein Profil keine Quellfreigaben, Bestätigungen für sensible Dateien oder Freigaben zum Ersetzen lokaler Arbeit überträgt.

## Comments

21.12.2026 · Welle 5. Gebaut in 1b1df30f9. Gemeinsame Prüfung in [Ticket 12](12-importreise.md#comments).

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Ein globales Profil in einem zweiten Projekt anwenden und die relative Zielauflösung prüfen.
