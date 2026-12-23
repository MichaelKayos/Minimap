---
stage: verify
---

# 02: Importdaten lokal und getrennt speichern

**What to build:** Einen eigenen SQLite-Adapter über einen fachlichen Profilport anbinden.

**Type:** task

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Zwei Umgebungen mit gleichnamigen Zielen sehen nach erneutem Öffnen jeweils nur ihre Zuordnungen, Vorgänge und Dateistände. Globale Profile sind separat adressierbar.
- [x] Der Speicher verknüpft Vorgang, Quellpfad, tatsächlich gewählten Zielpfad und letzten erfolgreichen Stand beider Seiten. Teilerfolge sind dauerhaft unterscheidbar.
- [x] Vertragstests prüfen konkurrierende Fenster, defekte und neuere Schemata sowie Schreibfehler im isolierten Profil. Sessiondaten und Projekt bleiben unverändert.

## Comments

21.12.2026 · Welle 1. Gebaut in 010b29f89. Gemeinsame Prüfung in [Ticket 12](12-importreise.md#comments).

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Zwei Projekte mit gleichnamigen Zielen öffnen und den Verlauf getrennt prüfen.
