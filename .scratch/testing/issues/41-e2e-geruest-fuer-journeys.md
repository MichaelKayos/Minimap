---
stage: build
---

# 41: Gerüst der E2E-Suite für Journeys nach Jobs

**Früher:** `technik/205`

**What to build:** Ordner, Muster, Hilfen, Lint-Regeln, Glossar und ADR, damit Journeys nach dem Rezept E2E-Journey geschrieben werden können, während die alten Fälle weiter laufen.

**Type:** task

**Status:** ready-for-agent

Strategie: `docs/e2e-teststrategie.md`. Rezept: `docs/howto/e2e-journey.md`. Plan: `.scratch/testing/specs/e2e-journeys.md`. Entscheidungen 3, 5, 7, 9, 14, 15 des Plans.

## Abnahmekriterien

- [x] Die Hilfen aus `tests/e2e/fake/support/` liegen unter `tests/e2e/support/`, die alten Specs importieren von dort, und die Stufe `fake` läuft grün mit unveränderter Zahl bestandener Fälle.
- [x] `tests/e2e/playwright.config.mjs` findet in der Stufe `fake` zusätzlich `tests/e2e/jobs/**/*.e2e.mjs` und `tests/e2e/eigenschaften/*.e2e.mjs`. Ein leerer Ordner ändert nichts.
- [x] Journeys unter `tests/e2e/jobs/` haben 120 s Zeit, alte Fälle weiter 45 s.
- [x] `byRole(rolle, name)` in `tests/e2e/support/harness.mjs` (auf `getByRole` aufgesetzt, im aktuellen Fenster oder in `within`) gibt es; `capture` aus `shared.mjs` heißt `readmeShot(name)` (wirkt nur mit `MINIMAP_E2E_SCREENSHOTS`). Beide haben einen Typ.
- [x] Eine ESLint-Regel für `tests/e2e/jobs/**` meldet CSS- oder XPath-Selektoren ohne den Kommentar `// ohne Namen: …` in der Zeile darüber. Ein Regeltest unter `tests/lint/` prüft einen Treffer und einen erlaubten Fall.
- [x] Eine ESLint-Regel für `tests/e2e/**` meldet `test.fixme` ohne Ticketnummer (`<bereich>/<NN>`) im Kommentar darüber, mit Regeltest unter `tests/lint/`.
- [x] Die Fälle in `tests/e2e/real/start.e2e.mjs` heißen `<Job> › <Use Case>` und gliedern sich in `test.step` nach der Strategie. Die Stufe `real` bleibt grün.
- [x] `GLOSSARY.md` hat unter „Für Entwickler“ die Einträge **Job**, **Use Case** und **Journey**.
- [x] `docs/adr/0022-e2e-prueft-journeys-nach-jobs.md` hält fest: E2E prüft Journeys nach Jobs; ausgeschlossen sind E2E als Ersatz für Coverage und Fälle ohne Grenze.
- [ ] Der Grundwert der Laufzeit der Stufe `fake` je System und Shard, gemessen aus den letzten fünf grünen CI-Läufen von `electron-e2e.yml` auf `main`, steht im Abschnitt „Laufzeit und Stabilität“ der Strategie.
- [x] `docs/howto/e2e-fall.md` und `docs/electron-testing.md` nennen die neuen Pfade unter `tests/e2e/support/`.
- [x] `npm run check` und `npm run test:e2e` laufen grün.

## Comments

- 2026-12-14, Writer: Grundwert der Laufzeit nicht aus `main` gemessen. `gh run list --workflow electron-e2e.yml --branch main --status success` liefert keinen Lauf; auf `main` gibt es nur zwei Läufe von Hand, beide seit Tagen `queued`. Gemessen sind darum die fünf letzten grünen Läufe aus Pull Requests gegen `main` (49238666390, 49241850013, 49248967691, 49255943532, 49274939481), Schritt „Prüfe Electron und erzeuge README-Screenshots“ je System und Teil. Werte und Verfahren in `docs/e2e-teststrategie.md`, „Laufzeit und Stabilität“.
- 2026-12-14, Writer: Für 54 offen: Playwright sortiert die Dateien nach Pfad, `eigenschaften/` läuft darum vor `fake/01-erster-start` (der zuerst laufen muss). Ebenso kennt `run.mjs --affected` (`scripts/lib/e2e-affected.mjs`) `jobs/` und `eigenschaften/` nicht: Eine Änderung dort fährt die ganze Stufe.

- 2026-12-14, Orchestrator: gebaut in Welle 1, Prüfung am Ende. Commits 3bef83370 bis 1422a43b5 auf feature/e2e-journeys. Stufe fake 218 bestanden, 1 übersprungen (vorher 219 Fälle); Stufe real 4/4; check:fast grün, Lint-Regeltests 31/31. `npm run check` folgt in der Gesamtprüfung.

- 2026-12-14, Orchestrator, Gesamtprüfung: `npm run check` auf da3a35991 grün (885 Testdateien, 9766 Tests bestanden, 36 übersprungen; Build, Budget und fallow ohne Befund). `npm run quality:change -- --base 5c84227d1` ohne neuen Befund.
  - Voller Fake-Lauf (Windows, Bildschirm gesperrt): 123 bestanden, 1 übersprungen, 8 gescheitert, 16,9 min, Untergrenze 117 erfüllt. 7 Fehler sind die Journeys mit Zwischenablage (01 nachinstallieren, 02 beendete-nachlesen, 03 ausgabe-lesen und Strg+V, 04 datei-ansehen, 05 Zwischenablage, 11 ausgabe-der-shell): bei gesperrtem Bildschirm ist die Zwischenablage für alle Prozesse unerreichbar. 1 Fehler `04/dateien-loeschen:76` (Entf erreichte den Explorer nicht), im Lauf von Job 04 allein grün (12 bestanden, nur datei-ansehen an der Zwischenablage gescheitert): wackelig, beobachten.
  - Offen außerdem: „Grundwert aus main“ ist aus PR-Läufen gemessen, Abweichung begründet; „Stufe `real` bleibt grün“ nicht gelaufen.
  - Fehlt: ein voller Lauf bei entsperrtem Bildschirm, am besten `npm run test:e2e:parallel`; deshalb bleiben die Kriterien mit grünem `test:e2e`/GREP-Lauf offen.

- 2026-12-14, Orchestrator: Stufe real auf da3a35991: 4 bestanden, 0 übersprungen, 26 s.

- 2026-12-14, Orchestrator, Lauf bei entsperrtem Bildschirm auf 2ea36d91e: `npm run test:e2e:parallel` grün (fake in 4 Teilen: 130 bestanden, 1 übersprungen; real 4, sprache 1, englisch 1 grün; 267 s). Unter Last einmal gescheitert, einzeln grün: `jobs/03-…/session-oeffnen-und-tippen.e2e.mjs:48` „Getipptes kommt in der Session an …“ (wackelt, beobachten). Alle Journeys mit Zwischenablage grün; rot gesehen mit zurückgenommenem `api.clipboard.writeText` (TerminalPane.vue, ShellTerminal.vue) und `readPaste` (TerminalPane.vue): 03 Ausgabe kopieren (:82), 03 Strg+V (:154), 11 Ausgabe der Shell (:118) scheitern am erwarteten Schritt. `npm run check` grün (s. o.).

- 2026-12-14, Orchestrator: Offen bleibt nur der Grundwert aus fünf grünen CI-Läufen auf `main` (gemessen wurde aus PR-Läufen, s. o.); darum bleibt das Ticket in der Bauspalte. Nach dem Merge aus den ersten `main`-Läufen nachtragen.
