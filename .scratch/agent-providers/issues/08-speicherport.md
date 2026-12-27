---
stage: verify
---

# 08: Transaktionalen Session-Speicher bereitstellen

**What to build:** SQLite und einen Fake hinter denselben Port für Register, Aliase, Ereignisse und Beziehungen stellen.

**Type:** task

**Blocked by:** 02, 06

**Status:** ready-for-agent

[Grundlage](../specs/speicherung.md) · [Lieferplan](../specs/lieferplan.md) · Grundlage

## Abnahmekriterien

- [x] Gemeinsame Tests prüfen Transaktionen, doppelte IDs, Generationen, Wiederanlauf und getrennte Cache-Inhalte.
- [x] Beschädigte, gesperrte und neuere Bestände liefern unterscheidbare Gründe. Der Hauptprozess bleibt bei großen Lesevorgängen bedienbar.

## Comments

12. Dezember 2026 · Welle 2, 679663e7 und Typkorrektur cc7e37b6. 14 Speicherfälle grün. Keine produktive Umschaltung. Gemeinsame Prüfung folgt.

12. Dezember 2026 · Welle 2 im freigegebenen Integrationslauf. Prüfungen auf dem gemeinsamen Stand folgen.

13. Dezember 2026 · Welle 2 mit 679663e7, cc7e37b6, fab33665b, a77b227dc. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Worker, konkurrierende Datenbankverbindung und geteilte Historie prüfen. Normale Profile bleiben bei JSON.
