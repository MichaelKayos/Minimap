---
stage: verify
---

# 25: `npm test` passt auf den Entwicklungsrechner

**Früher:** `codebase-quality/72`

**What to build:** `npm test` wird mit Vorgabewerten auf dem Entwicklungsrechner (7 GB) vom Kernel beendet, weil das Projekt `dom` mit `vmThreads` über 4,6 GB wächst.

**Type:** bug

**Blocked by:** quality/32

**Status:** ready-for-agent

Plan: [Politur](../../architecture/specs/politur.md), Paket 0.1. Belege im [Review](../../../docs/review/foundation-review-2.md).

## Was passiert

`npm test` wird mit Vorgabewerten auf dem Entwicklungsrechner (7 GB) vom Kernel beendet, weil das Projekt `dom` mit `vmThreads` über 4,6 GB wächst.

## Entwurf

Bezug: Review 2.1. **Was:** `npm test` wird mit Vorgabewerten vom Kernel beendet: Das Projekt `dom` läuft mit `pool: 'vmThreads'` in einem Prozess, der über 4,6 GB wächst. Die Zahl der Worker oder der Speicher je Worker wird in `vitest.config.ts` begrenzt (die Namen der Optionen in der Doku von Vitest 5 nachlesen, nicht raten), sodass niemand eine Umgebungsvariable kennen muss. CI darf mehr nehmen.

## Abnahmekriterien

- [x] `systemd-run --user --scope -p MemoryMax=4G -p MemorySwapMax=0 npm test` läuft dreimal hintereinander durch; Spitze des Speichers (`/usr/bin/time -v`) steht im Ticket.
- [x] Die Laufzeit steht daneben, mit dem Wert vorher (71 s mit drei Workern).
- [x] [ADR 0010](../../../docs/adr/0010-komponententests-mit-happy-dom.md) nennt die Grenze und den Grund; `testing/24` verweist darauf.
- [x] CLAUDE.md sagt in einem Satz, dass zwei Läufe von `npm run check` nicht nebeneinander laufen.

## Comments

- 2026-12-09, angelegt aus dem Plan Politur, Welle 0.

- 2026-12-09, Umsetzung (pol/codebase-quality-72), nichts abgehakt:
  - **Ansatz:** Projekt `dom` in `vitest.config.ts` auf `pool: 'threads'` (Vorgabe `isolate`) statt `vmThreads`. Kein Umgebungswert nötig; keine Obergrenze erhöht, nichts unterdrückt. CI braucht keine eigene Einstellung, die Grenze gilt dort mit.
  - **Warum nicht die anderen:** `vmThreads` wächst über 4,6 GB (die VM-Kontexte der 485 Dateien werden nicht freigegeben). Probiert unter `MemoryMax=4G`, alle vom Kernel beendet: `vmMemoryLimit: '400MB'` mit `vmThreads`; `vmForks` mit `vmMemoryLimit: '400MB'`; `--maxWorkers=3` (der Plan nennt dafür 3,6 GB, hier wurde auch das beendet, weil der Seitencache der cgroup mitzählt). `threads` ist schneller als `vmThreads` mit drei Workern. `forks` wurde nicht erneut gemessen, ADR 0010 nennt 62,7 s für 180 Dateien. Ein Beobachter zeigte bei `vmThreads` einen einzigen Prozess, der in 15 s auf 3,9 GB wuchs.
  - **Vorher** (Vorgabewerte, `systemd-run --user --scope -p MemoryMax=4G -p MemorySwapMax=0 npm test`): vom Kernel beendet („Beendet“), also keine Zeit- und Speicherwerte; die Zeile „71 s mit drei Workern“ im Ticket ist die letzte Messung des Plans (`--maxWorkers=3`, 3,6 GB), unter 4 GB beendet auch sie.
  - **Nachher** (Vorgabewerte, gleicher Aufruf, drei Läufe hintereinander, alle Exit 0, 485 Dateien grün): Laufzeit 55,7 / 56,3 / 56,5 s; Spitze der cgroup (`memory.peak`, Summe aller Prozesse, mit Seitencache) 2312 / 2202 / 2225 MB; `/usr/bin/time -v` „Maximum resident set size“ (nur der größte Prozess) 1428 / 1440 / 1434 MB. Kein Kernel-Abbruch.
  - Geändert: `vitest.config.ts`, ADR 0010, `testing/24` (Verweis), `CLAUDE.md` (ein Satz). `npm run check` nicht ausgeführt (nur `npm test`, `format`, `typecheck`, `lint`).
- 2026-12-09, Koordinator, Abschluss Welle 0: `npm run check` grün (482 Testdateien, 5357 Tests), `npm run test:e2e` grün (fake 103, real 3, sprache 1, englisch 1), `quality:change` gegen den Stand nach der Formatierung (ff364354) ohne neuen Befund mit Gate; Reviews Standards und Spezifikation eingearbeitet (bc36e9fb). CI auf PR 20, Stand e553c8be: Prüfungen grün unter Windows, macOS und macOS mit Node 26 (https://github.com/MichaelKayos/Minimap/actions/runs/48414495281), Electron E2E grün unter Windows und macOS (https://github.com/MichaelKayos/Minimap/actions/runs/48414495287; macOS im zweiten Versuch, der erste bekam keinen Runner). Kriterien abgehakt, in die Prüfspalte.
