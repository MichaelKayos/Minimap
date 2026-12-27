---
stage: verify
---

# 88: Überarbeitungen mit Rückmeldungen prüfen

**What to build:** Der Vergleich seit Übergabe zeigt zugeordnete Rückmeldungen und ermöglicht erneutes Kommentieren.

**Type:** task

**Blocked by:** 80, 87

**Status:** ready-for-agent

M6 · Agenten-Review · [Spezifikation, Q2, Q36, Q43, Q45, Q100](../specs/markdown-experience.md) · [Umsetzungsplan](../specs/markdown-experience-plan.md) · [Referenz B · Workspace](../prototype/markdown-experience/index.html)

## Abnahmekriterien

- [x] Zur Prüfung vorgelegte Punkte bleiben bis zur Nutzerentscheidung offen oder prüfbar. Erledigte Punkte sind wieder zu öffnen.
- [x] Vom markierten Absatz über eine simulierte Session bis zur Überarbeitung testen. Prüfen und Rücknahme bleiben getrennt.

## Comments

- eac3f57cd gebaut in Welle 14, Prüfung am Ende.
- eac3f57cd. Simulierter Weg über den Web-Transport mit Auswahl, Rückmeldung, Übergabe, externer Änderung, Prüfung und Wiederöffnen bestand in Chromium. 24 Unit-Tests, zwei im Nachtest. Ohne Notiz-IDs wird keine Zuordnung angenommen. Alte Notiztexte werden nicht rekonstruiert.
- 13. Dezember 2026 · Review-Zyklus mit Vergleich, Rücknahme, Status und erneuter Kommentierung in markdown-overhaul.web.mjs geprüft. [Gesamtprüfung](../specs/markdown-experience-stand.md) auf c9fc6fd2d bestanden. npm run check, npm run quality:change und Electron mit simulierten Anbietern (215/215) sind grün. Zur Nachprüfung, nicht geschlossen.
