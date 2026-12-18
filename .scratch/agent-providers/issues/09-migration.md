---
stage: verify
---

# 09: Claude- und native Bestände rücksetzbar übernehmen

**What to build:** Den Ablauf aus dem Migrationsplan einschließlich Backup, Probe und atomarer Umschaltung implementieren.

**Type:** task

**Blocked by:** 08, native-agent-sessions/05

**Status:** ready-for-agent

[Grundlage](../specs/migration.md) · [Lieferplan](../specs/lieferplan.md) · Grundlage

## Abnahmekriterien

- [x] Native UUIDs, Ereignisse, Claude-Aliase, Vorlagen und Layouts bleiben auflösbar. Ticketdateien bleiben bytegleich.
- [x] Abbruch an jeder Stufe, erneuter Start, Kollision, beschädigte Quelle und Rücksicherung sind getestet. Keine Nachricht oder Freigabe wird wiederholt.

## Comments

12. Dezember 2026 · Welle 3, 22bee094. 36 gezielte Tests grün. Ausschließlich isolierte Qualifikationsprofile. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 3 mit 22bee094, dfd3069f0, 11455bd46. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Die Probe ausschließlich mit künstlichen Profilen wiederholen. Keine produktive Umschaltung.
