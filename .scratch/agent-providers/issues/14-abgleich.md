---
stage: verify
---

# 14: Session-Liste und Ausfälle unabhängig abgleichen

**What to build:** Das lokale Register zuerst zeigen und je Anbieter inkrementell und fensterübergreifend aktualisieren.

**Type:** task

**Blocked by:** 11, 12, 13

**Status:** ready-for-agent

[Grundlage](../specs/speicherung.md) · [Lieferplan](../specs/lieferplan.md) · Grundlage

## Abnahmekriterien

- [x] Mit Fake-Uhr sind passive Fenster, Fokus, Backoff, Deaktivierung und geteilte Abfragen geprüft. Ein Ausfall löscht keine Verweise.
- [x] Zuvor aktive Einträge bleiben bis zum Nachweis ungeklärt. Fehlende, nicht erreichbare und gelöscht bestätigte Einträge sind unterscheidbar.

## Comments

12. Dezember 2026 · Welle 6, 7d14fa800 mit 16 in c7b1b10f9. 103 gezielte Tests grün. Getrennte Listen pro Quelle, ungültige Stände bleiben ohne Zugriffsfreigabe. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 6 mit 7d14fa800, c7b1b10f9, 27bcddf3a. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Bei einer fehlenden Liste bleibt die andere nutzbar. Die Löschanzeige benötigt einen ausdrücklichen Nachweis des Anbieters.
