---
stage: verify
---

# 23: Anbieterfehler und Diagnose verständlich machen

**What to build:** Geschlossene Fehlerarten, lokale Prüfungen, konkrete Abhilfe und Berichtsvorschau einführen.

**Type:** task

**Blocked by:** 19

**Status:** ready-for-agent

[Grundlage](../specs/betrieb.md) · [Lieferplan](../specs/lieferplan.md) · Codex-Terminal und Alltag

## Abnahmekriterien

- [x] Fehlendes Konto, Ablauf, Limit, falsche Version und Verbindungsabbruch haben lokalisierte Wege ohne automatische Ersatzanfrage.
- [x] Tests mit markierten Geheimnissen, Konten, Texten und Pfaden belegen die Bereinigung. Standardprüfung löst keine Modellanfrage aus.

## Comments

12. Dezember 2026 · Welle 5, 2dac5d877. 16 gezielte Tests bestanden. Keine Modellaufrufe und keine automatische Anmeldung zur Diagnose. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 5 mit 2dac5d877, 96998dbb9, 4132c0950. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Lokalen Bericht vor dem Kopieren prüfen. Die Vorschau enthält keine Gesprächsinhalte oder Zugangsdaten.
