---
stage: build
---

# 09: Ticketabnahmen und PR-Reviews getrennt anbieten

**What to build:** Die [Prüfliste](../../pruefliste/spec.md) um eigenständige PR-Reviews erweitern.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Die Abschlussübersicht trennt offene Punkte, Folgearbeit, Done-Nachweise und persönliche Freigabe mit Zeitpunkt und Commit.
- [x] Ticket und PR erscheinen getrennt und öffnen jeweils die richtige Seite. Die Rückkehr erhält den Filter.
- [x] Weder Freigabe noch Merge schließt verknüpfte Tickets. Die letzte Ticketabnahme ändert den PR nicht.
- [x] Die PR-Ansicht bleibt ohne verfügbare Ticketprüfseite benutzbar.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 73–75.

2026-12-21 · Welle 2 · 5f2022a94 · Eigenständiger PR-Zugang aus der Prüfliste. Der Zähler führt in den Review-Filter. Eine PR-Freigabe schließt keine Tickets. [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand. Die Zusammenfassung kam nach dem letzten grünen Entwurfsstand hinzu. Die neue Komponente ist lokal geprüft.
