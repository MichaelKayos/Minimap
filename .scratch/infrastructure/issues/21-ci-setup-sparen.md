---
stage: build
---

# 21: CI-Setup sparen und Shards nach Laufzeit teilen

**Früher:** `technik/228`

**What to build:** Caches für den Windows-Addon (`native:job-object`, Schlüssel aus seinen Quellen und der Node-Version), Electron (Cache-Ordner von `@electron/get`) und die Playwright-Browser (Schlüssel aus der Playwright-Version). `build:e2e` läuft einmal je Plattform in einem Build-Job und geht als Artefakt an die Shards. `tests/e2e/run.mjs --shard=i/n` teilt die Spec-Dateien nach `tests/e2e/timings.json` (wie `parallel.mjs`) statt nach Fallzahl. Spec: `.scratch/infrastructure/specs/ci-tempo.md` (Entscheidung 7).

**Type:** task

**Blocked by:** 19

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] `native:job-object` wird bei einem Treffer im Cache nicht neu gebaut.
- [ ] Electron und die Playwright-Browser kommen bei einem Treffer aus dem Cache.
- [x] Die Shards bauen nicht selbst, sondern laden das Artefakt.
- [ ] `--shard` teilt nach `timings.json`; die Aufteilung ist durch Unit-Tests unter `tests/unit/scripts/` gedeckt. Im PR liegen die Shards einer Plattform um höchstens etwa 20 % auseinander.

## Comments

Geprüft am 15.12.2026 im Worktree `ci-tempo-1` (Branch `feature/ci-tempo-1`): `npm run format:check`, `npm run check:fast`, `npx vitest run tests/unit/scripts`, `npm run quality:change -- --base d9661abc2` grün; YAML mit `@action-validator/cli` geprüft. `npm run check`: Formatprüfung, Typprüfung und Lint grün; der erste `npm test` scheiterte unter Last anderer Sessions an 5 Tests ohne Bezug zur Änderung (`setup.test.ts` Timeout, `App.test.ts`, `EndedList.test.ts`, `reichweite-der-shells.test.ts`), die einzeln grün liefen. Danach `MINIMAP_TEST_WORKERS=6 npm test` grün (13719 Tests), `build`, `budget`, `quality` und `CI=true npm run quality:health` (0 Funktionen über einer Schwelle) grün. Kein CI-Lauf: nichts gepusht.

- Offen, nur in der CI messbar: Cache-Treffer für Addon, Electron und Playwright-Browser (Aktion `.github/actions/setup`, `actions/cache@v6`; Electron über `electron_config_cache`, Browser über `PLAYWRIGHT_BROWSERS_PATH`, beide unter `$RUNNER_TEMP`), und die Abweichung der Shards im PR. `--shard` teilt nach `timings.json` (`timedShard` in `scripts/lib/e2e-plan.mjs`, Tests in `tests/unit/scripts/e2e-shard.test.ts`); mit den heutigen Zeiten 422/417/413 s, Fälle 100/83/66 (Mindestzahl 26 je Teil bleibt). Die 20 % prüft kein Unit-Test mit den echten Zeiten (sonst würde eine neue Messung fremde Änderungen rot machen). `run.mjs --shard` nach Zeit ist nicht in einem echten E2E-Lauf ausgeführt.
- Der Paketjob (Windows) baut das Addon immer selbst: `check-win-package.mjs` vergleicht unter GitHub Actions mit `native/job-object/build/Release/`, das ein Cache-Treffer nicht anlegt. Das Artefakt verliert Ausführrechte; `build:e2e` erzeugt nur JS-Bündel, darum ohne Folgen.
- Caches eines PRs sind auf ihn und main beschränkt; erst ein Lauf auf main (checks.yml) füllt sie für alle. Der erste PR-Lauf hat also keine Treffer.
- electron-builder lädt Electron für die Pakete in seinen eigenen Cache (`ELECTRON_BUILDER_CACHE`), nicht gecacht.
- Schritte in der Aktion haben keine eigenen `timeout-minutes` (in Composite-Aktionen nicht möglich); die Jobgrenzen gelten.
- Der Build-Job kostet je System eine Runner-Einrichtung mehr bis zum ersten Teil.
