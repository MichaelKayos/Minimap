# 07: fallow-Konfiguration nach der Sichtung

**What to build:** `.fallowrc.jsonc` setzt die Entscheidungen aus Ticket 05 um: gebündelte UI-Pakete, Ausnahme für die i18n-Kataloge, Tests ohne Duplikat-Prüfung, Schwellen ausdrücklich.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Die Pakete aus `BUNDLED_IN_RENDERER` (`scripts/licenses.mjs`) und `@vue-flow/*` werden nicht mehr als „devDependency in Produktion“ gemeldet; andere devDependencies schon (mit einem absichtlichen Import geprüft und wieder entfernt). Sie werden nicht über `ignoreDependencies` ausgenommen, damit sie weiter als ungenutzt gemeldet werden könnten.
- [ ] Die gleichnamigen Exporte in `src/shared/i18n/de/*` und `src/shared/i18n/en/*` gelten nicht als doppelte Exporte; andere doppelte Exporte weiter.
- [ ] `**/*.test.ts` und `tests/**` sind von der Duplikat-Prüfung ausgenommen, bleiben aber in der Prüfung auf toten Code.
- [ ] Die Schwellen stehen ausdrücklich in der Konfiguration: Duplikate mindestens 5 Zeilen / 50 Tokens, zyklomatisch 20, kognitiv 15 (fallow-Standard, mit Verweis auf Ticket 05).
- [ ] `npm run quality` zeigt 12 devDependency-, 10 Duplikat-Export- und 25 Duplikat-Befunde weniger als der Bericht vom 2026-12-07; `npm run check` grün.

## Comments

Entscheidungen 1, 4, 5 und 6 in `05-fallow-befunde-sichten.md`.
