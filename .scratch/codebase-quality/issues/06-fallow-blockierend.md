# 06: fallow blockierend schalten

**What to build:** `npm run quality` bricht in `npm run check` und in CI bei jedem fallow-Befund ab, nachdem die vorhandenen Befunde aufgeräumt sind.

**Type:** task

**Blocked by:** 05, 07, 08, 09, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `npm run quality` läuft auf dem aktuellen Stand ohne Befunde; der Deckel `MAX_HEALTH_FINDINGS` (Ticket 62) steht dann auf 0 und fällt als Konstante weg.
- [ ] `npm run check` und `checks.yml` brechen bei einem fallow-Befund jeder Art ab: toter Code, Duplikate, Komplexität und CRAP (geprüft mit einem absichtlich ungenutzten Export, der danach wieder entfernt ist).
- [ ] `scripts/quality.mjs` ist entfernt; `npm run quality` ruft fallow direkt auf und endet bei Befunden mit 1. In CI bekommt fallow weiter die Coverage aus dem Testschritt (Ticket 13).
- [ ] `docs/agents/issue-tracker.md` und `CLAUDE.md` erwähnen fallow nirgends mehr als „nur berichtend“.
- [ ] `../spec.md` („Einführung“) vermerkt, dass fallow blockierend ist.

## Comments

Die Aufräum-Tickets aus 05 stehen unter `**Blocked by:**`; die Tickets, die 17 anlegt, kommen dazu (Entscheidung „erst aufräumen, keine Baseline“ in `../spec.md`).

Stand 2026-12-10: Komplexität und CRAP blockieren schon gegen einen Deckel als Zahl (Ticket 62); hier bleiben die Duplikate und der Deckel 0.

Triage am 2026-12-08 mit dem Nutzer: blockiert lokal in `npm run check` und in CI, in allen Kategorien einschließlich CRAP. Die Tickets ab 18 aus 17 kommen beim Abschluss von 17 unter `**Blocked by:**` dazu.
