---
stage: verify
---

# 69: Mindestzahl der E2E durch die Fallliste ersetzen

**What to build:** `run.mjs` prüft einen Lauf gegen die Liste der Fälle, die Playwright für dieselbe Auswahl meldet, statt gegen `minimumPassed`: Jeder gelistete Fall ist bestanden.

**Type:** task

**Status:** ready-for-agent

Aus dem [Review der Testsuite](../../../docs/review/testsuite-review-2026-12-18.md), Befund 3. `minimumPassed.fake = 131` stammt aus 146 Fällen; heute sind es 172. 41 Fälle könnten verschwinden, ohne dass ein Lauf rot wird.

## Abnahmekriterien

- [x] Vor dem Lauf ermittelt `run.mjs` die Fälle der Auswahl (Stufe, Teil, `--files`, `--affected`, `MINIMAP_E2E_GREP`); danach scheitert der Lauf, wenn ein gelisteter Fall fehlt, übersprungen oder gescheitert ist.
  - Prüfung: standard · ein Fall mit `test.skip` lässt den Lauf scheitern · manual
- [x] Ein Fall in `test.fixme` mit Ticket (Quarantäne) zählt nicht als fehlend.
  - Prüfung: standard · Lauf mit einem `fixme` bleibt grün · manual
- [x] `minimumPassed` ist entfernt oder nur noch Untergrenze gegen eine leere Liste; `docs/e2e-teststrategie.md` („Mindestzahl“) beschreibt die neue Regel.
  - Prüfung: review · Doku und Code stimmen überein · manual
- [x] Unit-Tests für die Prüfung unter `tests/unit/scripts/`.
  - Prüfung: standard · Tests decken fehlend, übersprungen, gescheitert · manual

## Comments

- 2026-12-18, Umsetzung (Welle 1, PR #108): `run.mjs` listet vor dem Lauf die Fälle der Auswahl mit Playwright `--list` (`tests/e2e/listed-cases.mjs`, `-list.json`) und urteilt danach (`scripts/lib/e2e-expected.mjs`, `-verdict.json`): fehlend, nicht gelaufen, übersprungen oder gescheitert lässt den Lauf scheitern, `fixme` zählt als Quarantäne. `minimumPassed` ist entfernt; `docs/e2e-teststrategie.md` beschreibt die Fallliste. Echte Windows-Fälle der Stufe `real` tragen `@nur-windows` (`grepInvert`). `parallel.mjs` wiederholt nur, was das Urteil wiederholbar nennt.
  - Nach dem Gesamtreview: Das Urteil enthält auch Fehler außerhalb der Fälle und Vertragsabweichungen (dann keine Wiederholung, der Teil bleibt rot); den Bericht liest Valibot. Tests: `tests/unit/scripts/e2e-expected.test.ts`. CI-Ausgabe: „66 Fälle gelistet, 65 bestanden, 0 fehlen, …“ (Lauf 50276793787).
- 2026-12-18, abgehakt: Kriterien 1, 2, 3, 4 von 4. CI grün: Lauf 50280265155 auf 28b79e4b6 (Linux-Prüfungen und Linux-E2E im Entwurf). Alle Kriterien erfüllt, in die Prüfspalte.
