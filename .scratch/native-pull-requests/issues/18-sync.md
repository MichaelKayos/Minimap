---
stage: build
---

# 18: GitHub-Änderungen kontrolliert abgleichen

**What to build:** Titel, Beschreibung, Status, Kommentare und Reviews mit Vorschau abgleichen und GitHub Actions lesen.

**Type:** task

**Blocked by:** 08, 11, 17

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Diskussionsbeiträge zeigen ihre Sichtbarkeit. CI-Jobs, Logs und letzter Abgleich bleiben vom lokalen Prüfstand unterscheidbar.
- [x] Die Übersicht lädt über mehrere Seiten alle zugänglichen GitHub-PRs einschließlich geschlossener und gemergter PRs ohne lokale Zuordnung. Bei Ausfall bleiben lokale PRs und Favoriten zugänglich. Der letzte Abgleich ist erkennbar.
- [x] sync-prs bewahrt arbeitsstand und die Ticketauswahl. Ein importierter PR ohne Arbeitsstand erscheint unter „Ohne Zuordnung“.
- [x] Zwei Änderungen seit dem letzten Abgleich fordern eine Auswahl. Wiederholung verdoppelt keine Kommentare.
- [x] Lokale Checks, interne Prüfnotizen und Sessions fehlen in jeder ausgehenden Nutzlast. Eine Veröffentlichung braucht Bestätigung.
- [x] Tests mit simuliertem GitHub decken Offlinebetrieb, Verbindungswechsel und widersprüchliche Zustände ab. Ein externer Status startet keinen lokalen Merge.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 80–83.

2026-12-21 · Welle 4 · 0f8885bb3 · Seitennavigation, Abgleich, Konflikte, Threads und GitHub-Prüfungen. Getestet mit GitHub-Antworten im Testadapter. Unvollständige Antworten geben keine Freigabe. Der Abgleich wird vom Nutzer ausgelöst. [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand. GitHub-Prüfergebnisse sind sichtbar. Das vollständige Jobprotokoll bleibt auf GitHub.
