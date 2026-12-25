---
stage: verify
description: "An eine laufende Session eines ausgeschalteten Kontos anhängen, eine ohne Prozess nie wecken."
---
# 22: Laufende Sessions eines ausgeschalteten Kontos

**What to build:** Anhängen geht nur an laufende Sessions eines ausgeschalteten Kontos; eine ohne Prozess bleibt aus, und Minimap nennt den Grund.

**Type:** task

**Blocked by:** 19

**Status:** ready-for-agent

**Plan:** [Entwurf](../specs/konten.md) D25 · [ADR 0037](../../../docs/adr/0037-konten-als-eigene-konfigurationsordner.md)

## Abnahmekriterien

- [x] Eine laufende Session lässt sich anhängen; daneben steht „Konto in diesem Projekt aus“.
  - Prüfung: standard · Test der Route, Komponententest · studio
- [x] Eine Session ohne Prozess wird nicht geweckt, auch wenn `claude` sie noch führt. Minimap nennt den Grund.
  - Prüfung: critical · Test der Route · manual

## Comments

2026-12-24: Angelegt nach dem Grilling zu den Restpunkten (D23 bis D30).

2026-12-24: Gebaut in `src/main/ipc/routes/terminal.ts`. Ob ein Prozess läuft, sagt die `pid` aus `claude agents --json`.

- Belege: `terminal-account-off`, `SessionFooter`.

2026-12-24: Nach dem Review: Das Konto wird unmittelbar vor dem Anhängen noch einmal geprüft. Ein Workflow schreibt nicht mehr in eine offene Session, deren Konto aus ist. Die Antwort auf eine Rückfrage des Autopiloten wartet, statt die Session anzuhalten, die danach nicht weiterginge.

- Grenze: Endet der Prozess einer Session genau während des Anhängens, kann `claude attach` sie noch wecken.

2026-12-24: `CI grün` auf `739067126` (Linux, Windows und macOS).
