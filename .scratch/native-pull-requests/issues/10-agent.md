---
stage: build
---

# 10: Review an eine Agenten-Session übergeben

**What to build:** Ausgewählte Änderungen an eine Review-Session übergeben und Befunde mit Herkunft zurückführen.

**Type:** task

**Blocked by:** 08

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Ein unabhängiger Agent rekonstruiert für fremde PRs einen Prüfplan und markiert Annahmen. Während einer Korrektur bleibt der bisherige Prüfstand lesbar.
- [x] Der Auftrag zeigt den Prüfstand und die ausgewählten Inhalte vor dem Start. Abbruch startet keine Session.
- [x] Veraltete Befunde bleiben am ursprünglichen Stand. Eine Empfehlung gilt nie als menschliche Freigabe.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 67–76.

2026-12-21 · Welle 2 · 23cad21a9 · Prüfauftrag und schreibgeschützte Agentenübergabe für fremde PRs. Die Übergabe wurde mit simulierten Sessions getestet. Den Prüfplan eines realen Anbieters hat die Prüfung nicht bewertet. [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand. Das tatsächliche Ergebnis eines unabhängigen Agenten ist offen. Keine echte Session ausgelöst.
