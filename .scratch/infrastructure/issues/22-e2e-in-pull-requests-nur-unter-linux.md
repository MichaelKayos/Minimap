---
stage: build
---

# 22: E2E in Pull Requests nur unter Linux, je System ein Plattform-Job

**Früher:** `technik/232`

**What to build:** `checks.yml` prüft ESLint, Coverage, fallow mit Coverage, PTY, den Rauchtest im Browser (Chromium und WebKit) und Node 26 unter Linux; macOS und Windows haben je genau einen Job „Plattform“ mit `npm test`, `test:pty`, Paket und Paketstart. `electron-e2e.yml` führt die E2E-Suite bei Pull Requests nur unter Linux aus (Testbuild, drei Fake-Teile, `real`, `sprache`, `englisch`, Linux-Paket); macOS und Windows laufen nachts auf `main`, von Hand und mit dem Label `alle-systeme`. README-Screenshots nur unter macOS außerhalb von Pull Requests. Der Flake-Lauf misst auch Linux. Spec: `.scratch/infrastructure/specs/ci-plattformen.md` (Entscheidungen 1, 3, 4), ADR 0023.

**Type:** task

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Ein Pull Request ohne Label startet unter macOS genau einen Job und unter Windows genau einen Job.
- [ ] Die E2E-Suite läuft bei einem Pull Request unter Linux grün durch: drei Fake-Teile, `real`, `sprache`, `englisch` und der Start des Linux-Pakets.
- [ ] Das Label `alle-systeme` startet die E2E unter macOS und Windows, ohne den laufenden Linux-Lauf abzubrechen.
- [ ] Der Zeitplan startet die E2E aller drei Systeme auf `main`, unter macOS mit README-Screenshots.
- [ ] `tests/unit/scripts/ci-workflows.test.ts` und `flakes-workflow.test.ts` prüfen die neue Aufteilung.
- [ ] `docs/electron-testing.md` (Abschnitt CI) und ADR 0023 beschreiben sie.

## Comments
