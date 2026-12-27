# 53: CI unter Linux

**Früher:** `infrastructure/08`, davor `technik/39`

**What to build:** Typprüfung, ESLint und Unit-Tests laufen bei jedem Push auch auf einem Linux-Runner, und die E2E-Stufen laufen dort bei Pull Requests mit Xvfb.

**Type:** task

**Blocked by:** 52, 11

**Status:** ready-for-agent

## Herkunft

`.github/workflows/checks.yml` und `electron-e2e.yml` kennen nur `macos-15` und `windows-2025`. Electron braucht unter Linux eine Anzeige; `docs/electron-testing.md` nennt dafür Xvfb. Die Unit-Tests für die Linux-Plattform (`src/main/adapters/platform/linux.test.ts`) führen das bash-Skript echt aus und laufen bisher nur auf Rechnern von Entwicklern.

## Abnahmekriterien

- [ ] `checks.yml` hat einen Eintrag `ubuntu-latest` (oder die Referenz aus 37), Typprüfung, ESLint und Unit-Tests sind dort grün
- [ ] `electron-e2e.yml` hat denselben Runner mit Xvfb, alle Stufen grün
- [ ] `docs/electron-testing.md` beschreibt den Lauf unter Linux

## Comments
- Review 8. Dezember 2026: Nicht umgesetzt. `checks.yml` und `electron-e2e.yml` kennen weiter nur `macos-15` und `windows-2025` (kein `ubuntu`-Runner, kein Xvfb); `docs/electron-testing.md` beschreibt keinen Linux-Lauf in CI. Blockiert durch 06 und 38.
