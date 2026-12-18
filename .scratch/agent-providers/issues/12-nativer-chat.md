---
stage: verify
---

# 12: Nativen Chat über das Register öffnen

**What to build:** Den vorhandenen Codex-Adapter, Ereignisse, Anfragen, Arbeitsordner und Recovery an den gemeinsamen Einstieg anschließen.

**Type:** task

**Blocked by:** 10, native-agent-sessions/07, native-agent-sessions/09

**Status:** ready-for-agent

[Grundlage](../specs/architektur.md) · [Lieferplan](../specs/lieferplan.md) · Grundlage

## Abnahmekriterien

- [x] Chat und Claude können nebeneinander laufen. Ablehnung, verlorene Verbindung und erneutes Öffnen behalten den bestätigten Stand.
- [x] Keine zweite Chat-Implementierung, kein stiller CLI-Login und keine Ausweichabrechnung. Abgelöste Zugriffswege sind entfernt.

## Comments

12. Dezember 2026 · Welle 5, dfeba5a9b und dd7be00e7. 61 gezielte Tests vor dem Abgleich mit den Einstellungen. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 5 mit dfeba5a9b, dd7be00e7, edc8eed5a. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Native Anmeldung und Wiederanbindung im Paket bleiben Gegenstand der nativen Abnahme.
