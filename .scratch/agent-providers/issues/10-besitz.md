---
stage: verify
---

# 10: Session-Manager und exklusiven Zugriff verbinden

**What to build:** Gemeinsame Reservierungen vor nextAccess und native Laufverwaltung setzen und über Session-ID öffnen.

**Type:** task

**Blocked by:** 07, 09, native-agent-sessions/12

**Status:** ready-for-agent

[Grundlage](../specs/architektur.md) · [Lieferplan](../specs/lieferplan.md) · Grundlage

## Abnahmekriterien

- [x] Doppelte Anfragen, zwei Fenster, Alias über zwei Profile, verschwundene Ansicht und spätes Exit-Ereignis haben deterministische Fälle.
- [x] Ohne bestätigte externe Freigabe bleibt ein zweiter Schreiber gesperrt. Wiederanbindung erzeugt keinen weiteren Auftrag.

## Comments

12. Dezember 2026 · Welle 4, dbd60dab6 und Zusammenführung f83e7d443. 89 gezielte Tests mit den Richtlinien aus Ticket 13 bestanden. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 4 mit dbd60dab6, f83e7d443, 08fda2b53. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Zwei Fenster auf dasselbe Gespräch richten und bei Verbindungsverlust prüfen, dass kein zweiter Schreiber entsteht.
