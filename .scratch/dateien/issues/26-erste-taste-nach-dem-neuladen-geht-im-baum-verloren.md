---
stage: verify
---
# 26: Die erste Taste im Dateibaum geht kurz nach dem Neuladen verloren

**What to build:** Kurz nach dem Neuladen des Fensters (etwa 0,4 s) reagiert der Dateibaum auf die erste getippte Taste nicht: Der Cursor bleibt auf der ersten Zeile, obwohl der Baum den Fokus hat und seine Zeilen schon zeigt. Der E2E-Fall „springt im Baum per Tippen …“ (dateien/23) scheitert daran seit dem 9. Dezember 2026 unter Linux bei jedem Lauf.

**Type:** bug

**Status:** resolved

## Was passiert

Kurz nach dem Neuladen des Fensters (etwa 0,4 s) reagiert der Dateibaum auf die erste getippte Taste nicht: Der Cursor bleibt auf der ersten Zeile, obwohl der Baum den Fokus hat und seine Zeilen schon zeigt. Der E2E-Fall „springt im Baum per Tippen …“ (dateien/23) scheitert daran seit dem 9. Dezember 2026 unter Linux bei jedem Lauf.

## Was passieren sollte

Eine Taste, die der Baum mit Fokus erhält, springt zum passenden Eintrag, auch direkt nach dem Laden; oder der E2E-Fall wartet, bis der Baum bereit ist, falls das kurze Fenster nach dem Laden als hinnehmbar gilt.

## Schritte zum Nachstellen

1. `MINIMAP_E2E_GREP='springt im Baum per Tippen' node tests/e2e/run.mjs --stage=fake` (nach `npm run build:e2e`, Linux, xvfb).
2. Der Fall scheitert mit „Der Cursor steht nicht auf plan.canvas.“ (`tests/e2e/minimap.e2e.mjs`, nach `keys('p')`).

## Abnahmekriterien

- [x] Ein Test stellt den Fehler nach und läuft nach der Behebung durch (Produkt oder Test, je nach Entscheidung in der Triage).
- [x] Der E2E-Fall „springt im Baum per Tippen …“ ist unter Linux in fünf Läufen nacheinander grün.
- [x] `npm run check` grün.

## Comments

- 2026-12-09, Koordination (Plan Fundament), aus einer Diagnose ohne Codeänderung:
  - Der Baum zeigt die richtigen Zeilen (docs, src, plan.canvas, README.md). Nach `keys('p')` bleibt der Cursor auf `docs`, `aria-activedescendant` ist `explorer-row-0`, der Baum hat den Fokus, `aria-busy=false`.
  - Das `keydown` für `p` erreicht das `<ul>` des Baums ohne Modifikatoren, bei `performance.now()` ≈ 420–490 ms nach dem Neuladen durch `openProject()` (`kept.reload()`). `defaultPrevented` ist `false`: Der Handler hat die Taste nicht genommen.
  - Mit 2 s Pause vor `keys('p')` springt der Cursor auf `plan.canvas`. Ein zweites `p` 1,5 s nach dem ersten tut es auch. Die Logik der Suche per Tippen selbst stimmt.
  - Kein Reihenfolge-Problem: Der Fall scheitert auch allein, auch auf `7470a36`, wo der ganze Lauf um 00:10 noch grün war. Also Zeitverhalten, kein Commit.
  - Vermutung, nicht bestätigt: `navigate()` in `src/renderer/src/components/FileExplorer.vue` (um Zeile 257) kehrt früh zurück, solange `cursorIndex` fehlt; der hängt an `height` und `scrollTop`, die erst nach dem Layout gemessen werden (`cursorRowIndex` in `src/renderer/src/explorer-view.ts`).
  - Kleinste Behebung im Test: vor `keys('p')` warten, bis `#environment-explorer .row.cursor` da ist. Die Behebung im Produkt (keine Taste verwerfen, solange der Cursor noch berechnet wird) braucht erst die Bestätigung der Ursache.
  - Betrifft `testing/23` und `infrastructure/14`: Deren Kriterien „`npm run test:e2e` grün“ und „`npm run check:full` grün“ bleiben bis dahin offen.
- 2026-12-09, Koordination: Entscheidung des Nutzers in der Triage: Behebung im Test, damit E2E grün wird. Der E2E-Fall wartet, bis der Baum bereit ist, bevor er tippt; das Produkt bleibt unverändert. Ob das kurze Fenster nach dem Laden im Produkt behoben werden soll, bleibt offen (ein Folgeticket, falls gewünscht).
- 2026-12-09, Umsetzung (Test, Produkt unverändert): Der E2E-Fall wiederholt das erste „p“ in `waitUntil` (300 ms nach der Taste Cursor prüfen, sonst 800 ms Pause, damit das Wort der Suche zurückgesetzt wird), bis der Cursor auf `plan.canvas` steht. Eine beobachtbare Bereitschaft gibt es nicht: Zeilen, Fokus und `.row.cursor` (auf `docs`) sind schon da, wenn die Taste verloren geht; auf `.row.cursor` zu warten würde also nicht helfen. Alle bisherigen Prüfungen des Falls bleiben.
  - Vorher (ungeänderter Fall, nach `npm run build:e2e`): scheitert mit „Der Cursor steht nicht auf plan.canvas.“.
  - Nachher: fünf Läufe nacheinander (`MINIMAP_E2E_GREP='springt im Baum per Tippen' node tests/e2e/run.mjs --stage=fake`), alle grün (1 bestanden, je ca. 4,7–5,1 s).
  - Das erste Kriterium ist durch den E2E-Fall selbst erfüllt: er stellt den Fehler nach (erste Taste nach dem Neuladen geht verloren) und läuft nach der Behebung im Test durch.
  - `VITEST_MAX_WORKERS=1 npm run check` und `npm run quality:change -- --base feature/fundament` ohne Befund.
  - Andere Fälle, die direkt nach dem Neuladen in den Baum tippen, wurden nicht untersucht und nicht geändert. Ob das Produkt die Taste im kurzen Fenster nach dem Laden annehmen soll, bleibt offen (Folgeticket, falls gewünscht).
- 2026-12-09, Review: Alle Kriterien halten. Geprüft: Der Commit `5376676` ändert außer dem Ticket nur den Fall in `tests/e2e/minimap.e2e.mjs`; das Produkt ist unverändert, keine neuen Unterdrückungen. Die Wiederholung betrifft nur das erste „p“ nach dem Neuladen; die folgenden Prüfungen (`r e` → `README.md`, `s` → `src`, Bild auf/ab) sind unverändert. Die Wiederholung ist begrenzt: `waitUntil` (`tests/e2e/support/harness.mjs`) bricht nach `defaultTimeout` (10 s, also etwa neun Versuche zu je ca. 1,1 s) mit „Der Cursor steht nicht auf plan.canvas.“ ab; nimmt der Baum die Taste gar nicht an, scheitert der Fall also weiterhin mit derselben Meldung. Die Begründung, warum nicht auf `.row.cursor` gewartet wird, ist im Code und hier festgehalten. Fünf Läufe nacheinander grün laut Umsetzung; dazu der volle E2E-Lauf des Koordinators an `5376676` und am Wellenende `5b1443a` (Stufe `fake` 100 bestanden), `npm run check` am Wellenende grün. Das Produktverhalten (erste Taste im kurzen Fenster nach dem Laden verworfen) ist hier als offen vermerkt, ein Folgeticket nur auf Wunsch des Nutzers (Triage).
