# 20: Timeouts in `npm run check` unter Last

**Früher:** `testing/33`, davor `technik/193`

**What to build:** `npm run check` bleibt grün, wenn die Maschine durch andere Sessions ausgelastet ist.

**Type:** task

**Status:** ready-for-agent

Bezug: `always-on-agents` Q69.

## Was passiert

Bei voller CPU durch andere Sessions laufen in `npm test` wechselnde Tests in die Zeitgrenze von 5 s oder Worker starten nicht („Failed to start threads worker“). Öfter betroffen: `tests/unit/main/workflow/workflow.test.ts` („liest alle Tracker-Dateien dieses Repos ohne Fehler“), der das ganze `.scratch/` einliest. Einzeln sind alle grün.

## Abnahmekriterien

- [ ] Der Test, der das ganze Repo einliest, hat eine eigene, begründete Zeitgrenze.
- [ ] `npm test` richtet die Zahl der Worker nach freien Kernen und Last (oder nimmt eine feste, kleinere Zahl), dokumentiert in `CLAUDE.md` unter „Resource budget“.
- [ ] Ein `npm run check` neben einer zweiten schweren Arbeit bleibt grün.

## Comments
