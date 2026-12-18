# 35: CRAP: Tests für Migrationsskripte und Test-Helfer

**Früher:** `testing/79`, davor `codebase-quality/28`

**What to build:** Die 10 Funktionen in `scripts/scratch-migration/` und in Test-Helfern außerhalb von `tests/e2e/` mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `scripts/scratch-migration/mapping.mjs` `ticketInfo` (Zeile 58; zyklomatisch 11, kognitiv 9, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 58; zyklomatisch 11, kognitiv 9, CRAP 132).
- [ ] `scripts/scratch-migration/rewrite.mjs` `mapPath` (Zeile 55; zyklomatisch 11, kognitiv 10, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 55; zyklomatisch 11, kognitiv 10, CRAP 132).
- [ ] `scripts/scratch-migration/rewrite.mjs` `rewriteLink` (Zeile 81; zyklomatisch 11, kognitiv 11, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 81; zyklomatisch 11, kognitiv 11, CRAP 132).
- [ ] `scripts/scratch-migration/rewrite.mjs` `ticketLabel` (Zeile 100; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 100; zyklomatisch 6, kognitiv 4, CRAP 42).
- [ ] `scripts/scratch-migration/rewrite.mjs` Pfeilfunktion Ersetzung der Pfade in Backticks (Zeile 111; zyklomatisch 7, kognitiv 6, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 111; zyklomatisch 7, kognitiv 6, CRAP 56).
- [ ] `scripts/scratch-migration/rewrite.mjs` Pfeilfunktion Ersetzung der `Blocked by`-Zeile (Zeile 125; zyklomatisch 9, kognitiv 13, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 125; zyklomatisch 9, kognitiv 13, CRAP 90).
- [ ] `scripts/scratch-migration/rewrite.mjs` Pfeilfunktion `text.replace(re, (all, prefix, feature, rest) => …)` (Zeile 165; zyklomatisch 9, kognitiv 7, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 165; zyklomatisch 9, kognitiv 7, CRAP 90).
- [ ] `scripts/scratch-migration/rewrite.mjs` Pfeilfunktion `readdirSync(dir).flatMap(…)` (Zeile 210; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 210; zyklomatisch 6, kognitiv 4, CRAP 42).
- [ ] `tests/fakes/platform.ts` `runClaude` (Zeile 28; zyklomatisch 15, kognitiv 9, Abdeckung geschätzt (partial), CRAP 63,6): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 60 % Abdeckung). Stand 2026-12-08: weiter gemeldet (Zeile 28; zyklomatisch 15, kognitiv 9, CRAP 63,6).
- [ ] `tests/lint/gebuendelte-pakete.test.ts` `runtimeImports` (Zeile 31; zyklomatisch 12, kognitiv 15, Abdeckung geschätzt (partial), CRAP 43,1): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 50 % Abdeckung). Hinweis: Der Test ruft die Funktion schon auf. Vitest nimmt Testdateien aber immer aus der Coverage aus (geprüft: auch mit `--coverage.include` auf genau diese Datei fehlt sie im Ergebnis); die Funktion muss darum in ein Hilfsmodul ohne `.test` im Namen. Stand 2026-12-08: weiter gemeldet (Zeile 31; zyklomatisch 12, kognitiv 15, CRAP 43,1).
- [ ] `scripts/lib/devtools.mjs` `evaluate` (Zeile 48; zyklomatisch 6, kognitiv 2, CRAP 42, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `scripts/lib/smoke.mjs` `attachAndClose` (Zeile 38; zyklomatisch 5, kognitiv 4, CRAP 30, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `scripts/lib/smoke.mjs` `finish` (Zeile 80; zyklomatisch 5, kognitiv 4, CRAP 30, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] `vitest.config.ts` `resolveId` (Zeile 14; zyklomatisch 5, kognitiv 3, CRAP 30, gemessen 2026-12-08): CRAP unter 30, also kein fallow-Befund mehr.
- [ ] Die Funktionen aus `tests/` zählen in der gemessenen Coverage: Sie liegen in Modulen, die `coverage.include` in `vitest.config.ts` erfasst (nur diese Module, nicht ganz `tests/**`; Testdateien schließt Vitest immer aus), und fallow meldet sie mit `istanbul` statt `estimated`.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket quality/23 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich übriger Code. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

`scripts/scratch-migration/rewrite.test.ts` gibt es schon. Die übrigen Skripte und E2E-Teile, die sich nicht sinnvoll mit Vitest prüfen lassen, stehen unter `## Comments` von Ticket quality/23 und warten auf die Entscheidung des Nutzers.

2026-12-08: Die drei Kriterien zu `tests/e2e/fixtures.mjs` `seedFixtures` und `tests/e2e/support/harness.mjs` `waitUntil` und `selector` sind entfallen: Nach Entscheidung des Nutzers (Ticket quality/23, Option a) nimmt `.fallowrc.jsonc` `tests/e2e/**` per `health.ignore` aus Komplexität und CRAP aus, fallow meldet sie nicht mehr.

2026-12-08, neu gemessen: `npm test` mit echter v8-Abdeckung, dann `npm run quality -- health`. Von den 10 aufgelisteten Funktionen werden 0 nicht mehr gemeldet (abgehakt), 10 weiter; 4 neue Befunde aus dem Bereich ergänzt. Grund für die Verbesserung: Komponententests aus Ticket testing/83 und die Tickets 39–49, testing/85, testing/89, testing/96 und testing/97 sowie herausgezogene Logik; vor diesem Zweig meldete dieselbe Messung auf PR 20 noch 164 CRAP-Befunde, jetzt 65. Zeilennummern stammen aus der neuen Messung.
