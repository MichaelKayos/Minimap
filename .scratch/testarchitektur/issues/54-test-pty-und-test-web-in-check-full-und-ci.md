# 54: `test:pty` und `test:web` laufen in `check:full` und in CI

**Früher:** `infrastructure/14`, davor `technik/103`

**What to build:** Die Konformität des echten PTY (`npm run test:pty`) und der Rauchtest im Browser (`npm run test:web`) laufen in keiner Prüfung. So blieb unbemerkt, dass `dev:web` hängt.

**Type:** task

**Blocked by:** infrastructure/13

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.3. Plan: [Fundament](../../architecture/specs/fundament.md), Welle 1.

## Entwurf

- `check:full` in `package.json`: `npm run test:pty` und `npm run test:web` vor den E2E-Stufen.
- `test:web` braucht die Browser von Playwright (Chromium und WebKit); die Installation in `docs/electron-testing.md` beschreiben.
- `.github/workflows/checks.yml`: beide Läufe als Schritte. CI läuft seit dem 29. November 2026 nicht (`03`); die Workflow-Dateien werden trotzdem angepasst, die Prüfung in CI bleibt bis dahin offen.
- Unter Linux gehört der Job zu `08`.

## Abnahmekriterien

- [x] `npm run check:full` führt beide Läufe aus und ist unter Linux grün.
- [x] Die Workflow-Dateien enthalten beide Schritte.
- [ ] Offen bis `03`: ein grüner Lauf in CI. Das steht unter `## Comments`, das Kriterium bleibt bis dahin offen.
- [x] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.3.
- 2026-12-09, umgesetzt: `check:full` ruft nach `check` zuerst `test:pty`, dann `test:web`, dann `test:e2e` auf (`package.json`). `.github/workflows/checks.yml` führt `test:pty` aus und installiert mit `npx playwright install chromium webkit` die Browser, dann `test:web`. Abweichung vom Entwurf: nur `checks.yml`, nicht `electron-e2e.yml`; die Schritte laufen dort auf macOS und Windows (unter Windows überspringt `test:pty` die Linux- und macOS-Fälle). Ein Linux-Job in CI gehört zu `08`. `docs/electron-testing.md` (Befehlstabelle, Installation der Browser) und `README.md` beschreiben die neuen Stufen. Nicht geprüft: WebKit unter Windows in CI und der Lauf der Schritte in CI überhaupt.
- Einzeln unter Linux: `npm run test:pty` grün (15 bestanden, 1 übersprungen: ConPTY unter Windows), `npm run test:web` grün (8 bestanden, Chromium und WebKit).
- **`check:full` unter Linux nicht grün, Kriterium bleibt offen.** Zwei Läufe (`VITEST_MAX_WORKERS=1`, ein erster Lauf ohne diese Einstellung wurde vom Speicher beendet, Exit 137): `check`, `test:pty` und `test:web` liefen jeweils grün durch, dann scheiterte in `test:e2e`, Stufe `fake`, immer derselbe Fall, 99 bestanden, 1 fehlgeschlagen. Auch allein reproduzierbar (`MINIMAP_E2E_GREP="springt im Baum per Tippen" npm run test:e2e -- --stage=fake`: 0 bestanden, 1 fehlgeschlagen). Der Fall hängt nicht an dieser Änderung (kein Quelltext geändert):
  `tests/e2e/minimap.e2e.mjs:736 › springt im Baum per Tippen, mit „Datei suchen“ über dem Baum und ohne Fußleiste (dateien/23)`, `Error: Der Cursor steht nicht auf plan.canvas.` (`support/harness.mjs:223`, aufgerufen aus `minimap.e2e.mjs:764`). Die Pakettests danach (`scripts/check-package.mjs`) liefen deshalb nicht.
- `npm run check` grün auf dem rebasierten Stand (4523 Tests bestanden, 15 übersprungen), `npm run quality:change -- --base feature/fundament` ohne Befund.
- 2026-12-09, Review: Die beiden angehakten Kriterien halten. `checks.yml` enthält `test:pty`, `npx playwright install chromium webkit` und `test:web` (der Entwurf nennt nur `checks.yml`); `npm run check` grün im Wellenlauf (4525 bestanden, 15 übersprungen). `check:full` in `package.json` ruft nach `check` `test:pty`, `test:web`, dann `test:e2e` und `check-package.mjs` auf. Einzeln unter Linux nachgeprüft: `npm run test:pty` grün (15 bestanden, 1 übersprungen), `npm run test:web` grün (8 bestanden, Chromium und WebKit). Keine Änderung außerhalb des Umfangs, keine neuen `eslint-disable`, `fallow-ignore` oder Unterdrückungen. Offen: (1) `check:full` unter Linux grün: blockiert nur durch den E2E-Fall „springt im Baum per Tippen“ (Stufe `fake`), erfasst als `dateien/26` (Zeitrennen nach dem Neuladen, scheitert auch auf älteren Commits); danach `check:full` einmal ganz laufen lassen, auch die Pakettests. (2) Grüner Lauf in CI: wartet auf `03`, dabei prüfen, ob WebKit unter Windows läuft und die 15 Minuten `timeout-minutes` mit der Browser-Installation reichen. Nebenbei: Der Jobname in `checks.yml` nennt die beiden neuen Schritte noch nicht.
- 2026-12-09, Review: `check:full` unter Linux grün, Kriterium angehakt. Beleg: Lauf `VITEST_MAX_WORKERS=1 npm run check:full` auf `2e9bb9d` (enthält `5cf316d` und die Korrektur aus `dateien/26`), Exit 0. Laut Protokoll in dieser Reihenfolge: `check` (443 Testdateien, 4859 bestanden, 15 übersprungen; fallow ohne Abbruch), `test:pty` (28 bestanden, 1 übersprungen), `test:web` (10 bestanden), `test:e2e` (fake 101 bestanden, 6 übersprungen; real 3 bestanden, 1 übersprungen; sprache 1; englisch 1), dann `scripts/check-package.mjs` (AppImage gebaut, gestartet, Terminal angehängt, App beendet, kein Prozess übrig). Nur Linux; macOS und Windows nicht geprüft. Offen bleibt allein das CI-Kriterium: es braucht einen grünen Lauf von `.github/workflows/checks.yml` in CI, der erst mit `testarchitektur/56` wieder möglich ist; dabei prüfen, ob WebKit unter Windows läuft und `timeout-minutes: 15` mit der Browser-Installation reicht. Status bleibt, bis dahin nicht resolved.
