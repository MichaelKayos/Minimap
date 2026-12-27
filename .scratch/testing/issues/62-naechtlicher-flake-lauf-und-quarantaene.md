---
stage: build
---

# 62: Nächtlicher Flake-Lauf und Quarantäne

**Früher:** `technik/230`

**What to build:** Ein Workflow, der nachts auf `main` läuft (und von Hand startbar ist), wiederholt die E2E-Fake-Stufe und `test:web` mehrfach (Anzahl als Eingabe, Vorgabe 5) auf Windows und macOS. Er schreibt eine Flake-Liste je Test (Läufe, Fehler, erste Fehlermeldung) als Artefakt und in die Zusammenfassung des Laufs. `docs/e2e-teststrategie.md` beschreibt die Quarantäne: Ein Test mit Fehlern in der Liste kommt mit Ticket in `test.fixme` (Regel `e2e/fixme-with-ticket`); `retries` bleibt 0. Ursachen-Ticket für `15-tastatur` (Windows: Überschrift „Sessions“ nach dem Vollbild-Terminal fehlt). Spec: `.scratch/infrastructure/specs/ci-tempo.md` (Entscheidungen 6 und 8).

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Ein Workflow mit `schedule` und `workflow_dispatch` wiederholt Fake-Stufe und `test:web` n-mal je System und berichtet die Flake-Liste.
- [x] Die Auswertung ist ein Skript unter `scripts/` mit Unit-Tests.
- [x] `docs/e2e-teststrategie.md` und `.claude/skills/testing/SKILL.md` nennen Flake-Liste und Quarantäne.
- [x] Das Ursachen-Ticket für `15-tastatur` liegt unter `.scratch/technik/issues/`.

## Comments

### Umsetzung (15.12.2026)

- `.github/workflows/flakes.yml`: Job `plan` prüft `wiederholungen` (1 bis 10, beim Zeitplan 5) und rechnet die Frist (30 Minuten je Durchgang plus 30). Job `flakes` als Matrix Windows, macOS mit `max-parallel: 1` (macOS-Runner). Er baut wie `electron-e2e.yml` (`npm ci`, Job-Object-Addon unter Windows, `build:e2e`, Browser), fährt n-mal `node tests/e2e/run.mjs --stage=fake` mit eigenem `MINIMAP_E2E_ARTIFACTS` je Durchgang (der Bericht liegt dort als `fake-result.json`) und `test:web` mit `--reporter=list,json` und `PLAYWRIGHT_JSON_OUTPUT_FILE`, unter Windows nur Chromium. Rote Durchgänge halten die Schleife nicht an.
- `scripts/lib/flakes.mjs` (Tests: `tests/unit/scripts/flakes.test.ts`, Workflow: `flakes-workflow.test.ts`), Aufruf `scripts/measure/flakes.mjs`: Tabelle in `$GITHUB_STEP_SUMMARY`, JSON im Artefakt `flakes-<system>`. Ein fehlender oder leerer Bericht zählt als Durchgang ohne Bericht, nicht als grün.
- Ursachen-Ticket: 63.
- Offen, Kriterium 3: `docs/e2e-teststrategie.md` und `.claude/skills/testing/SKILL.md` gibt es auf `main` noch nicht (sie kommen mit dem E2E-Branch, 41 ff.). Flake-Liste und Quarantäne stehen darum vorerst in `docs/electron-testing.md` („Flakes und Quarantäne“). Nach dem Zusammenführen gehören je ein kurzer Absatz in beide Dateien; die Regel `e2e/fixme-with-ticket` kommt ebenfalls erst mit 41.
- 2026-12-15 (Nutzer): Schwelle der Quarantäne: zwei Fehler in zehn Läufen (wie `docs/e2e-teststrategie.md`), nicht schon ein Fehler in der Liste. In `docs/electron-testing.md` übernommen.

### Kriterium 3 (16.12.2026, 64)

- `docs/e2e-teststrategie.md` („Laufzeit und Stabilität“) nennt den Flake-Lauf mit seiner Liste und die Quarantäne: zwei Fehler in zehn Durchgängen eines Systems → Ursachen-Ticket und `test.fixme` mit Ticketnummer (Regel `e2e/fixme-with-ticket`), `retries` 0; Verweis auf `docs/electron-testing.md` („Flakes und Quarantäne“). `.claude/skills/testing/SKILL.md` (Schritt 5) sagt dasselbe knapp. Mitgenommen im Branch `feature/plattformfaelle-3`.
