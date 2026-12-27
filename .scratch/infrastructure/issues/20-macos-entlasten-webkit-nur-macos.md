---
stage: verify
---

# 20: macOS entlasten, WebKit nur auf macOS

**Früher:** `technik/227`

**What to build:** In `checks.yml` läuft macOS Node 26 nur Typprüfung und `npm test`. Lint, fallow, PTY und `test:web` laufen auf macOS nur unter Node 24. Unter Windows läuft `test:web` nur mit Chromium (Projekt `chromium` in `tests/web/playwright.config.mjs` auswählbar, z. B. `npm run test:web -- --project=chromium`). Die Typprüfung bekommt genug Heap, damit Node 24 auf macOS nicht überläuft. Spec: `.scratch/infrastructure/specs/ci-tempo.md` (Entscheidungen 4 und 5).

**Type:** task

**Blocked by:** 18

**Status:** ready-for-agent

## Abnahmekriterien

- [x] Je Push laufen in `checks.yml` höchstens 2 volle macOS-Jobs; Node 26 prüft nur Typen und Unit-Tests.
- [x] `windows-web` startet kein WebKit.
- [x] Die Typprüfung setzt `NODE_OPTIONS=--max-old-space-size=…` (oder Gleichwertiges) auf allen Systemen.
- [x] `docs/electron-testing.md` nennt, wo WebKit geprüft wird.

## Comments

Geprüft am 15.12.2026 im Worktree `ci-tempo-1` (Branch `feature/ci-tempo-1`): `npm run format:check`, `npm run check:fast`, `npx vitest run tests/unit/scripts`, `npm run quality:change -- --base d9661abc2` grün; YAML mit `@action-validator/cli` geprüft. `npm run check`: Formatprüfung, Typprüfung und Lint grün; der erste `npm test` scheiterte unter Last anderer Sessions an 5 Tests ohne Bezug zur Änderung (`setup.test.ts` Timeout, `App.test.ts`, `EndedList.test.ts`, `reichweite-der-shells.test.ts`), die einzeln grün liefen. Danach `MINIMAP_TEST_WORKERS=6 npm test` grün (13719 Tests), `build`, `budget`, `quality` und `CI=true npm run quality:health` (0 Funktionen über einer Schwelle) grün. Kein CI-Lauf: nichts gepusht.

- Unit-Tests in `tests/unit/scripts/ci-workflows.test.ts` prüfen Matrix, Bedingungen und Chromium-only.
- `windows-web` baut das Addon nicht mehr (`dev:web` braucht es nicht).
