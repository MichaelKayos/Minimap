---
stage: build
---

# 11: Lokale Workflows als Pflichtchecks auswerten

**What to build:** Projektregeln und Ergebnisse je geprüftem Stand in der Checkliste anzeigen.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Fehlende CI bleibt offen. Ein neuer Commit verlangt eine Bewertung der betroffenen Nachweise und bei Unsicherheit eine Empfehlung zur Gesamtprüfung.
- [x] Erfolg, Fehler, laufende, fehlende und veraltete Ergebnisse sind als Wort sichtbar. Nur aktuelle Erfolge erfüllen Pflichtchecks.
- [x] Tests unterscheiden optionale Checks, blockierende Diskussionen, menschliche Freigabe und unverzichtbare technische Prüfungen.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 56, 61–63.

2026-12-21 · Welle 3 · 945942669 · Laufjournal und verpflichtende Workflow-Nachweise. Nur aktuelle, erfolgreiche kritische Workflows erfüllen das lokale Prüfkriterium. Fehlende Quellkopien dürfen nicht still auf die Hauptkopie zurückfallen. [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand. Der Hinweis für ältere Befunde wurde ergänzt. Die Entscheidung über den vollständigen Umfang der Nachprüfung bleibt menschlich.
