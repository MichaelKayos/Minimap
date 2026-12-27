---
stage: verify
---
# 14: fallow-Konfiguration nach der Sichtung

**Früher:** `codebase-quality/07`

**What to build:** `.fallowrc.jsonc` setzt die Entscheidungen aus Ticket 12 um: gebündelte UI-Pakete, Ausnahme für die i18n-Kataloge, Tests ohne Duplikat-Prüfung, Schwellen ausdrücklich.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Die Pakete aus `BUNDLED_IN_RENDERER` (`scripts/licenses.mjs`) und `@xyflow/vue` werden nicht mehr als „devDependency in Produktion“ gemeldet; andere devDependencies schon (mit einem absichtlichen Import geprüft und wieder entfernt). Sie werden nicht über `ignoreDependencies` ausgenommen, damit sie weiter als ungenutzt gemeldet werden könnten.
- [x] Die gleichnamigen Exporte in `src/shared/i18n/de/*` und `src/shared/i18n/en/*` gelten nicht als doppelte Exporte; andere doppelte Exporte weiter.
- [x] `**/*.test.ts` und `tests/**` sind von der Duplikat-Prüfung ausgenommen, bleiben aber in der Prüfung auf toten Code.
- [x] Die Schwellen stehen ausdrücklich in der Konfiguration: Duplikate mindestens 5 Zeilen / 50 Tokens, zyklomatisch 20, kognitiv 15 (fallow-Standard, mit Verweis auf Ticket 12).
- [x] `npm run quality` zeigt 10 devDependency-, 9 Duplikat-Export- und 29 Duplikat-Befunde weniger als der Bericht nach PR20 (`../research/fallow/bericht-2026-12-07-nach-pr20.md`); `npm run check` grün.

## Comments

Entscheidungen 1, 4, 5 und 6 in `05-fallow-befunde-sichten.md`.

Nach dem Merge von PR20 (2026-12-07): `@xyflow/vue` ersetzt die drei `@vue-flow/*`-Pakete, die Tests unter `tests/e2e/` (jetzt Playwright) bringen vier Klon-Gruppen mehr; Zahlen angepasst. Die i18n-Kataloge sind 9 doppelte Exporte, nicht 10 (Ticket 12 hatte sich verzählt: 9 i18n-Paare und 6 in Ticket 16 ergeben die 15).

Umgesetzt (Branch cq/fallow-config). Zahlen `npm run quality` vor / nach: devDependency in Produktion 10 / 0, doppelte Exporte 15 / 6, Klon-Gruppen 57 / 28 (29 weniger, alle nur in Tests), tote Exporte und Typen unverändert (Tests bleiben in der Prüfung auf toten Code). `npm run check` grün.

Abweichung: fallow kennt keinen eigenen Schalter für „gebündelt“. `rules` und `overrides` gelten für das ganze Projekt (die Regel wäre für alle Pakete aus), `ignoreFindings` blendet Abhängigkeitsbefunde nie aus, `ignoreDependencies` nähme die Pakete auch aus der Prüfung auf ungenutzt. Es bleibt `toolingDependencies` eines inline-`framework`-Eintrags: Das nimmt nur die Meldung „devDependency in Produktion“ weg. Geprüft: Ein ungenutztes, so eingetragenes Paket wird weiter als ungenutzte devDependency gemeldet, und ein absichtlicher Import von `globals` in `src/renderer/src/main.ts` wurde als einziger Befund gemeldet (danach entfernt). Die Liste steht dadurch doppelt (`scripts/bundled-in-renderer.mjs` und `.fallowrc.jsonc`); `tests/lint/gebuendelte-pakete.test.ts` vergleicht beide. `toolingDependencies` ist laut Schema für „Werkzeug-Pakete“ gedacht, hier also etwas zweckentfremdet; das steht im Kommentar der Konfiguration.
