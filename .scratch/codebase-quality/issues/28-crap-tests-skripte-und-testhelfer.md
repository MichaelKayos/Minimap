# 28: CRAP: Tests für Migrationsskripte und Test-Helfer

**What to build:** Die 11 Funktionen in `scripts/scratch-migration/` und in Test-Helfern, die ohne Playwright laufen mit CRAP ab 30 sind von Tests abgedeckt, sodass fallow sie nicht mehr meldet.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `scripts/scratch-migration/mapping.mjs` `ticketInfo` (Zeile 58; zyklomatisch 11, kognitiv 9, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung).
- [ ] `scripts/scratch-migration/rewrite.mjs` `mapPath` (Zeile 55; zyklomatisch 11, kognitiv 10, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung).
- [ ] `scripts/scratch-migration/rewrite.mjs` `rewriteLink` (Zeile 81; zyklomatisch 11, kognitiv 11, Abdeckung 0 %, CRAP 132): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 47 % Abdeckung).
- [ ] `scripts/scratch-migration/rewrite.mjs` `ticketLabel` (Zeile 100; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung).
- [ ] `scripts/scratch-migration/rewrite.mjs` Pfeilfunktion Ersetzung der Pfade in Backticks (Zeile 111; zyklomatisch 7, kognitiv 6, Abdeckung 0 %, CRAP 56): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 23 % Abdeckung).
- [ ] `scripts/scratch-migration/rewrite.mjs` Pfeilfunktion Ersetzung der `Blocked by`-Zeile (Zeile 125; zyklomatisch 9, kognitiv 13, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung).
- [ ] `scripts/scratch-migration/rewrite.mjs` Pfeilfunktion `text.replace(re, (all, prefix, feature, rest) => …)` (Zeile 165; zyklomatisch 9, kognitiv 7, Abdeckung 0 %, CRAP 90): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 37 % Abdeckung).
- [ ] `scripts/scratch-migration/rewrite.mjs` Pfeilfunktion `readdirSync(dir).flatMap(…)` (Zeile 210; zyklomatisch 6, kognitiv 4, Abdeckung 0 %, CRAP 42): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 13 % Abdeckung).
- [ ] `tests/e2e/fixtures.mjs` `seedFixtures` (Zeile 73; zyklomatisch 5, kognitiv 7, Abdeckung geschätzt (none), CRAP 30): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 0 % Abdeckung).
- [ ] `tests/fakes/platform.ts` `runClaude` (Zeile 28; zyklomatisch 15, kognitiv 9, Abdeckung geschätzt (partial), CRAP 63,6): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 60 % Abdeckung).
- [ ] `tests/lint/gebuendelte-pakete.test.ts` `runtimeImports` (Zeile 31; zyklomatisch 12, kognitiv 15, Abdeckung geschätzt (partial), CRAP 43,1): CRAP unter 30, also kein fallow-Befund mehr (braucht mehr als 50 % Abdeckung). Hinweis: Der Test ruft die Funktion schon auf; geschätzt ist sie nur, weil `tests/**` nicht in `coverage.include` steht.
- [ ] Die Test-Helfer aus `tests/` zählen in der gemessenen Coverage (`coverage.include` in `vitest.config.ts` um genau diese Dateien erweitert, nicht um ganz `tests/**`), sodass fallow sie mit `istanbul` statt `estimated` meldet.
- [ ] Verhalten unverändert: vorhandene Tests grün. Wo eine Funktion zum Testen zerlegt wird (Logik in eine `.ts`-Datei ziehen), bleibt ihr Verhalten gleich.
- [ ] Keine `fallow-ignore`-Kommentare und keine Ausnahmen in `.fallowrc.jsonc`.
- [ ] `npm run check` grün.

## Comments

Aus der Sichtung in Ticket 17 (`../research/fallow/crap-sichtung-2026-12-08.md`), Stand 1142c4c, Bereich übriger Code. Einordnung nach der Regel in 17: keine dieser Funktionen liegt über zyklomatisch 20 oder kognitiv 15, darum „Test ergänzen“.

Messen: `npm test` (schreibt `coverage/coverage-final.json`), dann `npm run quality -- health`. fallow meldet ab CRAP 30,0 (einschließlich); CRAP = CC² · (1 − Abdeckung)³ + CC. Bei 0 % ergibt zyklomatisch 5 genau 30, darum heißt das Ziel „unter 30“ statt „≤ 30“. Zeilen gelten für den Stand oben und können wandern.

`scripts/scratch-migration/rewrite.test.ts` gibt es schon. Die übrigen Skripte und E2E-Teile, die sich nicht sinnvoll mit Vitest prüfen lassen, stehen unter `## Comments` von Ticket 17 und warten auf die Entscheidung des Nutzers.
