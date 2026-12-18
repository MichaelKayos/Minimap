---
stage: verify
---

# 19: Einrichtung und Anbietereinstellungen integrieren

**What to build:** Erkennung, überspringbare Einrichtung, Vorgaben, Status, Pfad, Versionshilfe und Verbindungen anbieten.

**Type:** task

**Blocked by:** 05, 13

**Status:** ready-for-agent

[Grundlage](../specs/bedienung.md) · [Lieferplan](../specs/lieferplan.md) · Codex-Terminal und Alltag

## Abnahmekriterien

- [x] Eine fehlende Installation verhindert weder Explorer noch Board. Login und lokale Pfadprüfung sind getrennt je Art bedienbar.
- [x] Deaktivierung bei laufender Arbeit verlangt eine Entscheidung. Ein geänderter Pfad beeinflusst nur neue Starts.

## Comments

12. Dezember 2026 · Bei konkurrierenden Einstellungen muss die erwartete Fassung noch aktuell sein. Getestet mit veralteter Speicheranfrage und neuen Sperren. Die Vorschau zeigt lokale Angaben. Die Prüfung des Direktstarts ist auf den Programmpfad begrenzt.

12. Dezember 2026 · Welle 4, 89b75f2b2 und 5c09faef7. 32 Node- und zwei DOM-Tests. Der eigene Pfad gilt für das direkte Terminal. Der native Adapter behält den qualifizierten Zugang. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 4 mit 89b75f2b2, 5c09faef7, c8c886486. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Anbieterauswahl bei zwei Fenstern, Ordnerregeln und explizite Bestätigung beim Abschalten prüfen. Die Bestätigung zeigt keine Liste einzelner laufender Aufträge.
