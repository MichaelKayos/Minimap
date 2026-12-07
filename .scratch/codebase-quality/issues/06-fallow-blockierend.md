# 06: fallow blockierend schalten

**What to build:** `npm run quality` bricht in `npm run check` und in CI bei jedem fallow-Befund ab, nachdem die vorhandenen Befunde aufgeräumt sind.

**Type:** task

**Blocked by:** 05, 07, 08, 09, 10, 11, 12, 13, 14, 15, 16, 17

**Status:** needs-triage

## Abnahmekriterien

- [ ] `npm run quality` läuft auf dem aktuellen Stand ohne Befunde.
- [ ] `npm run check` und `checks.yml` brechen bei einem fallow-Befund ab (geprüft mit einem absichtlich ungenutzten Export, der danach wieder entfernt ist).
- [ ] `../spec.md` („Einführung“) vermerkt, dass fallow blockierend ist.

## Comments

Die Aufräum-Tickets aus 05 stehen unter `**Blocked by:**`; die Tickets, die 17 anlegt, kommen dazu (Entscheidung „erst aufräumen, keine Baseline“ in `../spec.md`).
