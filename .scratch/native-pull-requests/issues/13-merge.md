---
stage: verify
---

# 13: Bestätigten Merge lokal ausführen

**What to build:** Die Merge-Entscheidung als ADR festhalten und den Git-Port für Squash und Merge-Commit erweitern.

**Type:** task

**Blocked by:** 11, 12

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Aufräumen ist standardmäßig abgewählt. PR-Integration und Merge in den Zielbranch sind getrennt. Repository-Regeln werden beachtet.
- [x] Vorschau nennt beide Branches, Commit-IDs, Strategie und Auswirkungen. Squash ist vorausgewählt. Abbruch ändert Git nicht.
- [x] Konflikte, laufende Schreiber, unsichere Zielzustände oder geänderte Spitzen verhindern die Ausführung. Prüfungen erfolgen erneut unter Reservierung.
- [x] Beide Strategien sind in temporären Repositories geprüft. Bei verlorenem Ergebnis wird der Git-Stand abgeglichen und der Merge nie blind wiederholt.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 84–85.

2026-12-21 · Welle 3 · 56781c5d7 · Merge-Vorschau, Squash und Merge-Commit mit Prüfung der Spitzen. Beide Strategien mit temporärem Git-Repository getestet. Grundlage ist [ADR 0039](../../../docs/adr/0039-pr-freigabe-und-merge.md). [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand.
