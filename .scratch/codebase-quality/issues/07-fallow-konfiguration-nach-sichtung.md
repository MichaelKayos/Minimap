# 07: fallow-Konfiguration nach der Sichtung

**What to build:** `.fallowrc.jsonc` setzt die Entscheidungen aus Ticket 05 um: gebündelte UI-Pakete, Ausnahme für die i18n-Kataloge, Tests ohne Duplikat-Prüfung, Schwellen ausdrücklich.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Die Pakete aus `BUNDLED_IN_RENDERER` (`scripts/licenses.mjs`) und `@xyflow/vue` werden nicht mehr als „devDependency in Produktion“ gemeldet; andere devDependencies schon (mit einem absichtlichen Import geprüft und wieder entfernt). Sie werden nicht über `ignoreDependencies` ausgenommen, damit sie weiter als ungenutzt gemeldet werden könnten.
- [ ] Die gleichnamigen Exporte in `src/shared/i18n/de/*` und `src/shared/i18n/en/*` gelten nicht als doppelte Exporte; andere doppelte Exporte weiter.
- [ ] `**/*.test.ts` und `tests/**` sind von der Duplikat-Prüfung ausgenommen, bleiben aber in der Prüfung auf toten Code.
- [ ] Die Schwellen stehen ausdrücklich in der Konfiguration: Duplikate mindestens 5 Zeilen / 50 Tokens, zyklomatisch 20, kognitiv 15 (fallow-Standard, mit Verweis auf Ticket 05).
- [ ] `npm run quality` zeigt 10 devDependency-, 9 Duplikat-Export- und 29 Duplikat-Befunde weniger als der Bericht nach PR20 (`../research/fallow/bericht-2026-12-07-nach-pr20.md`); `npm run check` grün.

## Comments

Entscheidungen 1, 4, 5 und 6 in `05-fallow-befunde-sichten.md`.

Nach dem Merge von PR20 (2026-12-07): `@xyflow/vue` ersetzt die drei `@vue-flow/*`-Pakete, die Tests unter `tests/e2e/` (jetzt Playwright) bringen vier Klon-Gruppen mehr; Zahlen angepasst. Die i18n-Kataloge sind 9 doppelte Exporte, nicht 10 (Ticket 05 hatte sich verzählt: 9 i18n-Paare und 6 in Ticket 10 ergeben die 15).
