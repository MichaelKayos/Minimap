# 56: fallow blockierend schalten

**Früher:** `quality/13`, davor `codebase-quality/06`

**What to build:** `npm run quality` bricht in `npm run check` und in CI bei jedem fallow-Befund ab, nachdem die vorhandenen Befunde aufgeräumt sind.

**Type:** task

**Blocked by:** quality/12, quality/14, compliance/01, quality/15, quality/16, quality/17, quality/18, quality/19, quality/20, quality/21, quality/22, quality/23, 26, 27, 28, 29, 30, 31, testing/75, 32, 33, 34, 35, 36, 37, 38

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `npm run quality` läuft auf dem aktuellen Stand ohne Befunde; der Deckel `MAX_HEALTH_FINDINGS` (Ticket quality/25) steht dann auf 0 und fällt als Konstante weg.
- [x] `npm run check` und `checks.yml` brechen bei einem fallow-Befund jeder Art ab: toter Code, Duplikate, Komplexität und CRAP (geprüft mit einem absichtlich ungenutzten Export, der danach wieder entfernt ist).
- [ ] `scripts/quality.mjs` ist entfernt; `npm run quality` ruft fallow direkt auf und endet bei Befunden mit 1. In CI bekommt fallow weiter die Coverage aus dem Testschritt (Ticket quality/19).
- [x] `docs/agents/issue-tracker.md` und `CLAUDE.md` erwähnen fallow nirgends mehr als „nur berichtend“.
- [x] `../spec.md` („Einführung“) vermerkt, dass fallow blockierend ist.

## Comments

Die Aufräum-Tickets aus 05 stehen unter `**Blocked by:**`; die Tickets, die 17 anlegt, kommen dazu (Entscheidung „erst aufräumen, keine Baseline“ in `../spec.md`).

Stand 2026-12-10: Komplexität und CRAP blockieren schon gegen einen Deckel als Zahl (Ticket quality/25); hier bleiben die Duplikate und der Deckel 0.

Triage am 2026-12-08 mit dem Nutzer: blockiert lokal in `npm run check` und in CI, in allen Kategorien einschließlich CRAP. Die Tickets ab 18 aus 17 kommen beim Abschluss von 17 unter `**Blocked by:**` dazu.

- 2026-12-12, Abgleich mit `origin/main` (`324d9e2c`): `fc09b990` stellt Duplikate auf blockierend und setzt `MAX_HEALTH_FINDINGS` auf 0. [`npm run check`](../../../package.json) und [CI](../../../.github/workflows/checks.yml) rufen die Qualitätsprüfung nach `npm test` mit gemessener Coverage auf. Toter Code, Import-Zyklen und Grenzverletzungen liefern ebenfalls einen Fehlerstatus. Der [Bereichstext](../../quality/spec.md) beschreibt den gemergten Zustand. Für die Abnahme fehlen der vollständige Prüflauf und die im zweiten Kriterium genannte Probe mit einem ungenutzten Export.
- Die Konstante `MAX_HEALTH_FINDINGS` und das [Prüfskript](../../../scripts/quality/quality.mjs) bestehen weiter. Das Skript steuert Coverage und die getrennten Konfigurationsläufe. Das ursprüngliche Kriterium zur Entfernung von Konstante und Skript bleibt offen. `npm run quality -- <Fall>` ist weiterhin für bewusst berichtende Einzelabfragen verfügbar.

- 2026-12-12, Gegenprobe mit Archiv von `8c9ba442`. Ein zusätzliches `export const deliberateUnusedForQualityProbe = 1` in `src/main/sessions/session-inventory.ts` ließ `npm run quality` beim ersten Schritt mit Exit 1 abbrechen (`Unused exports (1)`, `artifacts/next/probe.log`). Export im Archiv wieder entfernt. Auf dem unveränderten Zweig meldet die Prüfung mit Coverage null Befunde.

- 2026-12-12, `npm run check` auf `8c9ba442` mit vier Vitest-Workern bestanden. 719 Dateien, 8.469 Tests bestanden, 34 übersprungen. Build, Einstiegsbudget und Qualität grün. `npm run quality:change -- --base 324d9e2c` ohne neuen Befund.

- 2026-12-18, Konsolidierung: Das Entfernen des Deckels `MAX_HEALTH_FINDINGS` (erstes Kriterium) beschreibt [07](07-deckel-reste-entfernen.md) genauer; beide zusammen umsetzen.
