---
stage: verify
---

# 03: Import im Modul und Explorer starten

**What to build:** Den Navigationseintrag Import & Sync und die drei Wege zur Quellauswahl einrichten.

**Type:** task

**Blocked by:** 01

**Status:** ready-for-agent

[Ausbaustufe 1.0](../specs/import-plan.md) · [Spezifikation](../specs/import.md)

## Abnahmekriterien

- [x] Datei- und Ordnerdialog, externe Drops und eingefügte Dateilisten führen zur gleichen Auswahl. Reiner Text löst keinen Import aus.
- [x] Beim Drop ist der Zielordner vorbelegt. Projektwurzel, andere Unterordner und neu anzulegende Pfade sind wählbar. Abbruch hinterlässt keine Ordner.
- [x] Tastaturbedienung und beide Sprachen sind geprüft. Interne Dateidrags, Terminal-Drops und das Einfügen im Editor funktionieren weiter.

## Comments

21.12.2026 · Welle 2. Gebaut in 923b81cc7, 6427f282a. Gemeinsame Prüfung in [Ticket 12](12-importreise.md#comments).

21.12.2026 · Geprüft auf Windows x64 bis ea52b59e5. `npm run check` und `npm run quality:change -- --base 30fb9f4c4` bestanden. Im Review bitte prüfen: Unter macOS und Linux Dateilisten aus dem Systemdateimanager einfügen und einen Ordner direkt auf den Explorer ziehen.
