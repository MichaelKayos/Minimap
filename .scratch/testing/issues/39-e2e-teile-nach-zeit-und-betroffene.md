---
stage: verify
---

# 39: E2E-Teile nach Zeit und betroffene Dateien aus dem Diff

**Früher:** `technik/202`

**What to build:** `tests/e2e/parallel.mjs` teilt die erste Stufe nach gemessener Dauer statt nach Fallzahl, und ein Agent bekommt aus seinem Diff die Spec-Dateien, die seine Änderung berühren.

**Type:** task

**Status:** ready-for-agent

## Kontext

Im parallelen Lauf braucht der längste Teil 6:44, der kürzeste 3:38. Ausgeglichen wären es etwa 5 Minuten. Heute wählt ein Agent die Dateien mit `--files=` von Hand. Siehe [e2e-messung.md](../research/e2e-messung.md).

## Abnahmekriterien

- [x] Die Teile werden aus den zuletzt gemessenen Zeiten gebildet; ohne Messung gilt die heutige Teilung.
- [x] Eine Zuordnung von Bereichen unter `src/` zu Spec-Dateien liefert für einen Diff die betroffenen Dateien; ohne Treffer läuft der Kern.
- [x] Unit-Tests für Teilung und Zuordnung; Laufzeit vorher und nachher gemessen.

## Comments

### 2026-12-14: umgesetzt, Laufzeit noch nicht gemessen

- **Teile nach Zeit:** `tests/e2e/parallel.mjs` liest `tests/e2e/timings.json` (Spec-Datei → Sekunden) und teilt die alphabetische Dateiliste mit `e2eChunks` (`scripts/lib/e2e-plan.mjs`) in zusammenhängende Stücke. Unter diesen gilt die Teilung mit dem kürzesten längsten Teil. Die Reihenfolge bleibt wie im seriellen Lauf, weil sich die Dateien eines Teils eine App teilen. Jeder Teil startet `run.mjs --stage=fake --part=<i> --files=<ganze Namen>` und schreibt `fake-<i>-result.json`, wie mit `--shard`; das Wiederholen liest den Namen aus `e2eParts`. Dateien ohne Messung zählen mit dem Median. Ohne `timings.json` und mit `MINIMAP_E2E_INBOX_BENCH=1` gilt weiter `--shard=<i>/<n>`; die CI (`--shard=n/3`) ist unverändert.
- **Ganze Namen in `--files`:** Ein Eintrag, der auf `.e2e.mjs` endet, wählt genau diese Datei, sonst gilt der Anfang wie bisher.
- **Zeiten:** `node scripts/measure/e2e-timings.mjs [<run-ordner>] --write` trägt die Zeiten aller `fake*-result.json` eines Laufs in `timings.json` ein. Ältere Messungen anderer Dateien bleiben, gelöschte Dateien fallen heraus. Gesät aus dem seriellen Lauf `artifacts/e2e/run-hxCDul` (60 Dateien, 1007 s in Fällen). Daraus geschätzt, nur aus den Zeiten in Fällen gerechnet: vier Teile mit 243, 245, 252 und 267 s, drei Teile mit 338, 334 und 335 s. Wie lange die Teile mit Start und Last wirklich brauchen, ist nicht gemessen.
- **Betroffene Specs:** `node tests/e2e/run.mjs --affected[=<ref>]` vergleicht mit der Abzweigung von `<ref>` (ohne Angabe `main`), samt ungespeicherter und neuer Dateien, und fährt die betroffenen Dateien; `--list` nennt sie nur. Die Zuordnung `AREAS` in `scripts/lib/e2e-affected.mjs` ordnet Bereiche unter `src/renderer/src/` (auch `components/<bereich>/` und passende Stores und Composables) Anfängen von Spec-Namen zu. Eine geänderte Spec-Datei läuft immer selbst mit. `src/main/`, `src/shared/`, `src/preload/`, Bereiche ohne Zuordnung (Stores und Composables ohne eigenen Bereich, Stile, `ui`, Dialoge), Harness, Fixtures, `tests/fakes/`, `tests/fake-claude/`, `package.json` und jeder unbekannte Pfad (auch `scripts/lib/`, `run.mjs`) fahren die ganze erste Stufe. Nur Dokumente, Tickets, Unit- und Lint-Tests und Werkzeuge (`scripts/dev`, `measure`, `package`, `quality`): der Kern. Die Grenze ist bewusst vorsichtig gezogen.
- **Unit-Tests:** `tests/unit/scripts/e2e-plan.test.ts` (Teilung zusammenhängend und ausgeglichen, Reihenfolge wie Playwright, mehr Teile als Dateien, fehlende Zeiten, ganze Namen, Berichtsnamen), `e2e-timings.test.ts` (Eintragen, Median), neu `e2e-affected.test.ts` (Bereiche, längster Pfad, Spec selbst, Rückfall auf die ganze Stufe, Kern; jeder Anfang in `AREAS` passt auf eine vorhandene Spec).
- **Geprüft:** `npm run format`, `npx tsc -p tsconfig.scripts.json --noEmit`, `npx tsc --noEmit -p tests/e2e/tsconfig.e2e.json`, `npm run check:fast` (grün) und `npm run quality:change` (ohne neuen Befund aus diesem Ticket; übrig bleiben `vue-eslint-parser` und zwei CRAP-Befunde in `src/renderer/src/stores/entry-menu.ts` aus anderen Änderungen, mit geschätzter Abdeckung). `npm run check` und E2E liefen in dieser Sitzung nicht, auf Anweisung des Orchestrators.
- **Offen:** Das dritte Kriterium bleibt offen, bis die Laufzeit des parallelen Laufs vorher und nachher gemessen ist. Neue Grenzen zwischen den Teilen können Abhängigkeiten zwischen Spec-Dateien sichtbar machen, die die Teilung nach Fällen bisher verdeckte; ein E2E-Lauf mit den neuen Teilen steht aus.

**2026-12-14, Prüfung (Orchestrator):** `npm run check` grün (873 Testdateien, 9631 Tests bestanden, 36 übersprungen), `npm run quality:change` ohne neuen Befund (Commit 3fb219f3f).

**2026-12-14, Messung (Orchestrator):** Vier parallele Läufe mit den Teilen nach Zeit (22 Kerne, 37 GB frei), Wandzeit samt einzelnem Wiederholen: 410, 388, 407 und 414 s; die Teile selbst 356–377 s. Vorher mit `--shard`: 405 s grün, 421 s rot, 460 s samt Wiederholen. Die Teile laufen jetzt gleich lang (geschätzt 243–267 s in Fällen), unter Last bringt das aber nur wenig Wandzeit, weil jeder Teil langsamer wird. Jeder Lauf war grün, aber nur mit einzelnem Wiederholen: in drei von vier `05b › suche/07` (Ursache 40), dazu wechselnd `16-popup-ziehen`, `28-shell-oeffnen`, `17-subagents`. Ein Versuch, die Teile um 8 s versetzt zu starten, verschob die Ausfälle nur und kostete 20 s; verworfen.
