---
stage: verify
---
# 19: Echte Coverage für fallow

**Früher:** `codebase-quality/13`

**What to build:** Vitest misst Coverage in `npm run check` und gibt sie an fallow, damit der CRAP-Wert auf gemessener statt geschätzter Abdeckung beruht; danach sind die CRAP-Befunde neu gezählt.

**Type:** task

**Blocked by:** 14

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `@vitest/coverage-v8` ist exakt gepinnt (gleiche Version wie `vitest`), ohne neuen Eintrag in `allowScripts`.
- [x] `npm test` (oder ein Schritt in `npm run check`) schreibt Coverage in einem Format, das `fallow --coverage` liest; der Ordner ist in `.gitignore`.
- [x] `npm run quality` nutzt diese Coverage, wenn sie da ist; ohne Coverage läuft es wie bisher (mit Hinweis).
- [x] In CI (`checks.yml`) bekommt fallow die Coverage aus dem Testschritt.
- [x] Die Laufzeit von `npm run check` ist vorher/nachher gemessen und im Ticket notiert.
- [x] Ein neuer Bericht `../research/fallow/crap-<datum>.md` listet die CRAP-Befunde mit echter Coverage, als Grundlage für Ticket 17.
- [x] `npm run check` grün, CI unter Windows und macOS grün.

## Comments

Entscheidung 6 in Ticket 12: Ohne Coverage schätzt fallow die Abdeckung aus dem Modulgraphen (171 der 227 Befunde waren nur CRAP). Bekannte Grenze: Pfade, die nur E2E prüft, zählen auch mit Coverage als ungetestet.

**Umsetzung (2026-12-08, Branch `cq/coverage`):**

- `@vitest/coverage-v8` 5.1.2 exakt gepinnt (installiert ist `vitest` 5.1.2), kein Paket der neuen Abhängigkeiten hat ein Installationsskript, `allowScripts` unverändert.
- `npm test` ist jetzt `vitest run --passWithNoTests --coverage`. `vitest.config.ts`: Provider v8, nur der Reporter `json` (Istanbul), Ziel `coverage/coverage-final.json`, erfasst `src/**/*.ts` und `scripts/**/*.mjs` auch ohne Test. Ein direkter `vitest run <datei>` schreibt keine Coverage; `npm test -- <datei>` schon (dann nur Teilwerte bis zum nächsten vollen `npm test`). `coverage/` steht in `.gitignore`.
- `scripts/quality.mjs` setzt `FALLOW_COVERAGE` auf den absoluten Pfad der Datei, wenn sie da ist und weder `--coverage` noch `FALLOW_COVERAGE` angegeben sind. Abweichung vom Plan „per `--coverage`“: `fallow dead-code` und `fallow dupes` lehnen `--coverage` ab („unexpected argument“, Exit 2), die Variable lesen nur health, audit und der kombinierte Lauf. Fehlt die Datei, läuft fallow wie bisher und `quality.mjs` schreibt einen Hinweis auf stderr. Geprüft mit und ohne `coverage/`: `npm run quality`, `-- --format json` (sauberes JSON auf stdout), `-- health --format json`, `-- dead-code`, `-- dupes`, alle Exit 0; mit Datei `coverage_model: istanbul`, ohne `static_estimated`. `.fallowrc.jsonc` unverändert.
- fallow findet `coverage/coverage-final.json` auch selbst; die Variable macht es ausdrücklich und unabhängig davon.
- CI: `checks.yml` führt `npm test` und danach `npm run quality` im selben Job aus, die Coverage aus dem Testschritt liegt also da; kein zweiter Testlauf. Der Pfad kommt aus `import.meta.url` und gilt unter Windows und macOS. **CI nicht ausgeführt** (aus dieser Session nicht möglich): Kriterien 4 und 7 bleiben darum offen, `stage` unverändert.
- Laufzeit `npm run check`, gleiche Maschine: vorher 144 s (erster Lauf nach `npm ci`), nachher 121 s und 126 s (Vitest-`Duration` 21,4 s → 27,5 s und 25,6 s); alle Läufe Exit 0. Die Schwankung zwischen Läufen (parallel arbeiten andere Sessions auf der Maschine) ist größer als der Aufwand der Coverage. Getrennt gemessen, abwechselnd je zweimal `vitest run` ohne/mit `--coverage`: `Duration` 18,6/19,1 s ohne, 24,1/21,4 s mit, also etwa 2–5 s mehr. Darum steckt die Coverage direkt in `npm test` statt in einem eigenen Schritt.
- Bericht: `../research/fallow/crap-2026-12-08.md`. Befunde 228 → 261, nur CRAP 159 → 192 (der Bericht nach PR20 nannte 227/158; der eine Befund mehr ist `runtimeImports` im Wächter-Test aus Ticket compliance/01). Von 205 Befunden mit CRAP-Anteil sind 74 gemessen und 131 weiter geschätzt (109 Vue, 21 Tests, 1 Main); 128 der geschätzten liegen schon bei 0 %. Der Bericht gilt für den Stand vor den Tickets 20–16 und lässt sich mit dem dort genannten Befehl neu erzeugen.
- Bekannte Grenzen: Pfade, die nur E2E prüft, zählen als ungetestet. Vue-Komponenten bekommen keine Messung, weil Vitest kein Vue-Plugin hat und kein Unit-Test eine Komponente lädt. `npm run quality` allein nutzt die Coverage auf der Platte, auch wenn sie veraltet ist.

**Nachtrag (2026-12-08, mit Ticket 23):** Die Coverage erfasst jetzt auch `src/**/*.vue`. Die Grenze oben („Vitest hat kein Vue-Plugin“) gilt nicht mehr: `vitest.config.ts` lädt seit den Tickets 20–16 `@vitejs/plugin-vue`, und viele Komponenten haben SSR-Tests (`render.testutil.ts`). Geprüft: `npm test` grün, `coverage/coverage-final.json` enthält 141 `.vue`-Dateien mit Funktionsnamen und Zeilen wie im Quelltext (in 79 davon läuft mindestens eine Funktion), fallow ordnet sie zu. Befunde mit CRAP-Anteil: geschätzt 78 → 22 (56 in Vue-Komponenten jetzt gemessen; übrig sind 21 in `tests/` und 1 in `src/main`), gemessen 73 → 158; insgesamt 153 → 182 Befunde, weil 29 Komponentenfunktionen, die die Schätzung für teilweise abgedeckt hielt, gemessen bei 0 % liegen. Die SSR-Tests erreichen nur den Weg bis vor `onMounted`; Handler und Logik danach bleiben bei 0 %, das ist ehrlich so. Templates (`<template>`) bekommen von fallow keinen CRAP-Wert.

**Nachprüfung (2026-12-08, Review-Lauf):** `npm run check` auf dem Stand von `feature/new-areas-codebase-quality-session-templates` grün (Exit 0; typecheck, lint, Tests mit Coverage, `quality` berichtend). `checks.yml` führt `npm test` (schreibt `coverage/coverage-final.json`) vor `npm run quality` im selben Job aus; `gh pr checks 20` zeigt die Jobs „Typprüfung, ESLint, Unit-Tests und fallow“ für Windows und macOS (auch Node 26) als bestanden. Damit sind Kriterium 4 und 7 abgehakt. Nicht geprüft: ob fallow in CI tatsächlich `coverage_model: istanbul` meldet (nur lokal gesehen); der Electron-Job war beim Prüfen noch nicht fertig.
