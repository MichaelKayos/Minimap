---
stage: build
---

# 02: Arbeitsstand mit Board-Umfang und PRs verbinden

**What to build:** Den vorhandenen PR-Record v2 und die Arbeitsstand-ID gemäß [Vertrag](../specs/vertrag.md) zusammenführen.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Persönliche Favoriten und lokale Pfade verlassen den Rechner nicht. Verantwortliche und Beteiligte des Stands dürfen von denen der PRs abweichen.
- [x] Tests zeigen null, einen und mehrere PRs je Stand sowie importierte Records ohne Bezug. Fremde IDs bleiben erhalten.
- [ ] Epic, Feature und einzelnes Ticket lassen sich kombinieren. Überlappungen zählen einmal. Änderungen am Epic erweitern keine gespeicherte PR-Auswahl.
- [x] Die fünf Stufen, fehlende Stufe, Draft, Blocker und done sind unabhängig voneinander lesbar. Ein Wechsel wirkt nur auf den ausgewählten PR.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 1–4, 91.

2026-12-21 · Welle 1 · 4e294f3c1 · PR-Record v2, fünf Stufen, Arbeitsstand und Board-Verweise. Ein Epic übernimmt die aktuelle Auswahl der zugehörigen Features. Im Review prüfen, dass spätere Änderungen des Epics die Ticketauswahl des PRs nicht verschieben. [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand. Die Kombination und Überschneidung verschiedener Board-Verweise bitte mit einem echten Epic prüfen.
