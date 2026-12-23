---
stage: build
---

# 17: Lokalen PR mit GitHub verbinden

**What to build:** Den GitHub-Zugang des nativen Chats für explizite Veröffentlichung und Verknüpfung nutzen.

**Type:** task

**Blocked by:** 07

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Die Vorschau benennt Konto, Repository, Quelle, Ziel und Inhalte. Forks sowie PRs ohne Arbeitsstand sind abgedeckt.
- [x] Ein unveröffentlichter Draft bleibt bis zur ausdrücklichen Veröffentlichung lokal. Verknüpfen erhält den Favoriten und führt die Listenzeilen zusammen.
- [x] Ziel, Branches und veröffentlichter Stand werden geprüft. Push und Veröffentlichung haben getrennte Bestätigungen.
- [x] Ein vorhandener PR kann verbunden und getrennt werden. Lokale ID, Nummer und Verlauf bleiben auch offline erhalten.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 77–79.

2026-12-21 · Welle 4 · 96853722a · Getrennte Vorschau für Push, Veröffentlichung, Kopplung und Trennung. Getestet mit simuliertem GitHub. Kein echter Push in ein Test-Repository. Für Schreibaktionen sind origin, gh-Konto und übereinstimmende Spitzen erforderlich. [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand. Fremde PRs lassen sich lesen. Veröffentlichung und Koppeln über Repository-Grenzen hinweg sind nicht freigegeben.
