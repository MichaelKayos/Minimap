---
stage: verify
---

# 12: Abhängigkeiten zwischen PRs auflösen

**What to build:** Aus Quell- und Zielbranches einen aufklappbaren Stapel ableiten.

**Type:** task

**Blocked by:** 07

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Beim Merge einer Basis bleiben abhängige Branches erhalten. Eine Aktualisierung wird mit ihren Auswirkungen angeboten.
- [x] Explizite Blocker aus blocked_by sind von Branch-Abhängigkeiten unterscheidbar. Zwei PRs im selben Arbeitsstand sind zunächst unabhängig.
- [x] Ein dreistufiger Stapel zeigt direkte Nachfolger. Zyklische oder mehrdeutige Daten führen zu einem Hinweis statt einer Endlosschleife.
- [x] Nach Zielwechsel werden Abhängigkeiten aktualisiert. Ein noch benötigter Branch ist gegen Aufräumen geschützt.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 22, 86.

2026-12-21 · Welle 3 · 155874106 · Abhängigkeiten, explizite Blocker und lokaler Zielwechsel. Der Vergleichswechsel schreibt keine Git-Historie um. Eine verknüpfte GitHub-Basis bleibt vor Ort unverändert. [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand.
