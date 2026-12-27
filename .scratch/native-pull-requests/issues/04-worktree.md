---
stage: build
---

# 04: Haupt-Worktree und parallele PRs verwalten

**What to build:** Im Arbeitsstand die Hauptarbeitskopie und die Arbeitskopien der einzelnen PRs unterscheiden.

**Type:** task

**Blocked by:** 03

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ein zweiter Schreiber erhält eine eigene Arbeitskopie oder wartet. Wiederanlauf und Übernahme prüfen die laufenden Prozesse. Leser dürfen dieselbe Kopie nutzen.
- [x] Ein neuer Arbeitsstand erhält einen neuen Haupt-Worktree. Der erste Draft verwendet diesen Worktree ohne eine weitere Arbeitskopie anzulegen.
- [x] Ein erster PR kann den freien Haupt-Worktree nutzen. Zwei parallele PRs haben getrennte Quellbranches und Arbeitskopien.
- [x] Die Auswahl eines PRs ändert weder Checkout noch laufende Sessions. Ein belegter Branch verhindert eine doppelte Anlage.
- [ ] Fehlende Arbeitskopie, fehlender Branch und Ordner ohne Git sind unterscheidbar. Erneute Verknüpfung erhält die Arbeitsstand-ID.

## Comments

Grundlage sind die [Spezifikation](../spec.md) und der [Umsetzungsplan](../specs/umsetzung.md).

2026-12-21 · [Interview](../specs/entscheidungen.md), Fragen 16, 18, 87, 95–98, 105–106.

2026-12-21 · Welle 1 · ca178885e · Reservierung der Quellkopie und explizite Wiederverwendung einer freien Zuordnung. Für den ersten PR in einem neuen Git-Stand entsteht ein neuer Worktree. Die vorhandene Arbeitskopie eines bestehenden Stands muss dem Projekt nachweisbar zugeordnet sein. [Prüfstand von PR 112](../specs/pruefung.md).

2026-12-21 · [CI für dea6cdda7](https://github.com/MichaelKayos/Minimap/actions/runs/50825007350) grün, einschließlich Tests, Abdeckung, Qualitätsprüfung, Build und Linux-E2E. Lokal unter Windows meldete `npm run check` bei `vue-tsc` den Fehler `RangeError: Maximum call stack size exceeded` (Exit-Code 1). Die vollständige Typprüfung mit `--noEmit --incremental false -p tsconfig.web.json` bestand. Fehlende Quelle und fehlender Checkout müssen für jede betroffene Plattform manuell unterschieden werden.
