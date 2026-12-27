---
stage: build
---

# 17: Externe Gespräche und Verlauf einbinden

**What to build:** Bestätigte Speicherbereiche seitenweise und ohne Übernahme abgleichen und die gemeinsame Leseansicht nutzen.

**Type:** task

**Blocked by:** 04, 14, 16

**Status:** ready-for-agent

[Grundlage](../specs/codex.md) · [Lieferplan](../specs/lieferplan.md) · Codex-Terminal und Alltag

## Abnahmekriterien

- [ ] Externe Quelle, Besitzer und Konto sind getrennt. Nur passende Ordner erscheinen, doppelte Quellen werden sicher abgeglichen.
- [x] Lesen startet keinen Turn. Eine fehlende Seite löscht nichts. Native und externe Nachrichten, Werkzeuge, Fehler und Freigaben sind mit Fixtures abgedeckt.

## Comments

12. Dezember 2026 · Welle 7, f72afd9e0. Tests für Adapter, IPC und Oberfläche mit Fakes. Nur explizites Lesen im schon verbundenen isolierten Chatprofil. Kein automatischer Zugriff auf das reguläre CLI-, IDE- oder Desktop-Profil. Gemeinsame Prüfung folgt.

13. Dezember 2026 · Welle 7 mit f72afd9e0, 0bc09b69f. [Gesamtprüfung, Fehlläufe und Nachlauf](../specs/abnahme-2026-12-13.md). `npm run check` und beide Änderungsprüfungen bestanden. Fake-Stufe in vier Gruppen, letzte Gruppe nach Inbox-Fehler wiederholt, danach 216/216. Das isolierte Konto und die Leserechte sind geprüft. Herkunft und externer Besitzer bleiben unbekannt. Die erste Bedingung für reguläre externe Quellen ist noch offen, persönliche CLI-Profile bleiben unangetastet.
