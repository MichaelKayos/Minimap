# 02: SQLite im Desktop-Paket qualifizieren

**What to build:** Den bisherigen Windows-Versuch im echten Electron-Paket mit dem vorgesehenen Speicherport wiederholen.

**Type:** research

**Status:** resolved

[Grundlage](../specs/speicherung.md) · [Lieferplan](../specs/lieferplan.md) · Grundlage

## Abnahmekriterien

- [ ] Je Zielsystem sind Version, Paket, Öffnen, konkurrierende Fenster, Sperren, Volltext, Backup und Wiederherstellung geprüft oder ausdrücklich offen.
- [ ] Messungen bei großen Historien und unterbrochener Migration begründen die Implementierungswahl. Nicht qualifizierte Kombinationen bleiben gesperrt.

## Comments

12. Dezember 2026 · [Versuch und offene Nachweise](../research/sqlite/README.md) · [Folgen für die Umsetzung](../research/README.md).

## Answer

Die [beiden Versuche im isolierten Windows-Paket](../research/sqlite/README.md) belegen WAL, Sperren, Volltext, Backup und Wiederanlauf nach Prozessabbruch. Für Ticket 08 einen langlebigen Worker mit begrenzten Abfragen prüfen. Das vollständige Minimap-Paket, die Antwortzeit unter Last, macOS und Linux sind offen. Aus diesem Versuch folgt keine produktive Umschaltung.
