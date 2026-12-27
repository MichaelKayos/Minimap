---
stage: verify
---

# 19: Keine doppelten Unit-Jobs, CI bricht früh ab

**Früher:** `technik/226`

**What to build:** Der Job `unit` in `electron-e2e.yml` entfällt (Unit-Tests nur in `checks.yml`). Die Electron-Shards laufen mit `fail-fast: true`. `electron-stages`, `screenshots` und die Pakete hängen nur an den Shards der eigenen Plattform und laufen nach einem roten Shard nicht weiter (`!cancelled()` entfällt). Spec: `.scratch/infrastructure/specs/ci-tempo.md` (Entscheidungen 2 und 3).

**Type:** task

**Blocked by:** 18

**Status:** ready-for-agent

## Abnahmekriterien

- [x] `electron-e2e.yml` hat keinen Job, der Typprüfung oder `npm test` wiederholt; der Kopfkommentar stimmt.
- [x] Die Shards stehen auf `fail-fast: true`; Windows-Folgejobs warten nicht auf macOS-Shards.
- [x] Kein Folgejob startet nach einem roten Shard seiner Plattform.
- [x] Die Pflicht-Checks (Branch-Schutz) sind geprüft: entfallene oder umbenannte Jobnamen sind dem Nutzer gemeldet.

## Comments

Geprüft am 15.12.2026 im Worktree `ci-tempo-1` (Branch `feature/ci-tempo-1`): `npm run format:check`, `npm run check:fast`, `npx vitest run tests/unit/scripts`, `npm run quality:change -- --base d9661abc2` grün; YAML mit `@action-validator/cli` geprüft. `npm run check`: Formatprüfung, Typprüfung und Lint grün; der erste `npm test` scheiterte unter Last anderer Sessions an 5 Tests ohne Bezug zur Änderung (`setup.test.ts` Timeout, `App.test.ts`, `EndedList.test.ts`, `reichweite-der-shells.test.ts`), die einzeln grün liefen. Danach `MINIMAP_TEST_WORKERS=6 npm test` grün (13719 Tests), `build`, `budget`, `quality` und `CI=true npm run quality:health` (0 Funktionen über einer Schwelle) grün. Kein CI-Lauf: nichts gepusht.

- Branch-Schutz: `branches/main/protection` gibt 404; das Ruleset `main` (28787818) verlangt nur Pull Request, keine Löschung, kein Force-Push, **keine Status-Checks**. `gh pr checks 73 --required`: keine Pflicht-Checks. Umbenennungen brechen also nichts. Neue Namen: `Windows / …`, `macOS / …` (Strang aus `electron-e2e-plattform.yml`), `Schnellprüfung / …`; entfallen: `Typprüfung und Unit-Tests (macos|windows)`, `Paket für Windows x64`/`Paket für macOS arm64` heißen jetzt `<System> / Paket`. In `checks.yml`: Matrix-Jobs heißen `ESLint, Unit-Tests und fallow (macos|windows)` und `Typprüfung und Unit-Tests (macos, Node 26)` statt `Typprüfung, ESLint, Unit-Tests und fallow (…)`; `Browser (Windows, Chromium und WebKit)` heißt `Browser (Windows, Chromium)`.
- Das Windows-Paket wartet jetzt auf die Windows-Teile (früher lief es sofort).
