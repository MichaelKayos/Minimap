# CI-Tempo und Flakes

Entschieden am 15. Dezember 2026 (Q1–Q9, Grilling in der Session zu PR #73). Ziel: Die CI meldet Rot so früh wie möglich, verbraucht weniger macOS-Runner, und Flakes werden mit Daten statt mit Retries behandelt.

## Befund (138 Läufe, 14.–15.12.2026)

- 43 von 91 roten Jobs scheiterten an `lint` oder `quality`. Rot wurde es im Median erst 974 s (lint) bzw. 1362 s (quality) nach dem Start des Jobs, weil `quality` (13 s) hinter `lint` und `npm test` steht.
- Typprüfung und `npm test` laufen doppelt: in `checks.yml` und im Job `unit` von `electron-e2e.yml` (je 660–730 s).
- Der ganze macOS-Block läuft für Node 24 und Node 26 (je etwa 2100 s). Dazu kommen 8 macOS-Jobs je Push bei etwa 5 Runnern. 44 macOS-Jobs warteten ohne Runner bis zum Zeitlimit.
- `unit`, `electron-stages` und `macos-package` hängen mit `needs: electron` an der ganzen Matrix, also auch an den macOS-Shards. Sie laufen auch nach einem roten Shard weiter (`!cancelled()`). Alle Matrizen haben `fail-fast: false`.
- `native:job-object` wird je Lauf achtmal gebaut (52–59 s). Für Electron und die Playwright-Browser gibt es keinen Cache. `build:e2e` wird in jedem Shard gebaut. Shard 1/3 braucht etwa 290 s, 2/3 und 3/3 etwa 200 s (Playwright-Sharding nach Fällen; `timings.json` nutzt nur `parallel.mjs`).
- Flakes:
  - WebKit unter Windows (`test:web`): 11 Klick-Timeouts in 9 verschiedenen Tests, nie auf macOS.
  - Vitest-Timeouts unter Windows in den `ioSuites` (5000 ms, trotz serieller Ausführung) und in `setup.test.ts`.
  - Heap-Überlauf der Typprüfung auf macOS Node 24.
  - E2E: `15-tastatur` (Windows) und Bracketed Paste (in PR #73 behoben).

## Entscheidungen

1. **Schnellprüfung als erstes Tor:** ein Job auf Ubuntu mit `format:check`, `oxlint`, Typprüfung und fallow ohne Coverage (Dead Code, Zyklen, Grenzen, Duplikate). Alle anderen Jobs hängen mit `needs` an ihm. Ziel: Rot nach höchstens etwa 4 Minuten.
2. **Doppelte Unit-Jobs streichen:** Der Job `unit` in `electron-e2e.yml` entfällt. Unit-Tests laufen nur in `checks.yml`.
3. **Früher abbrechen:** `fail-fast: true` für die Electron-Shards. Folgejobs ohne `!cancelled()`, mit `needs` nur auf die Shards der eigenen Plattform.
4. **macOS entlasten:** Node 26 läuft nur Typprüfung und `npm test`. Lint, fallow, PTY und `test:web` laufen nur unter Node 24.
5. **WebKit nur auf macOS:** Unter Windows läuft `test:web` nur mit Chromium.
6. **Retries bleiben 0** in E2E und Web. Ein Fall, der in zehn Läufen mindestens zweimal scheitert, kommt mit Ticket in Quarantäne (`test.fixme`; Schwelle entschieden am 15.12.2026). Ursachen-Tickets für die bekannten Flakes.
7. **Setup sparen:**
   - Caches für den Windows-Addon, Electron und die Playwright-Browser.
   - `build:e2e` einmal je Plattform, als Artefakt an die Shards.
   - Shards nach `timings.json`.
8. **Testarchitektur:**
   - Unit- und Komponententests tragen die Abdeckung, E2E prüft nur Journeys.
   - `testTimeout` und `hookTimeout` ausdrücklich in `vitest.config.ts`.
   - Ein nächtlicher Lauf auf main wiederholt die E2E-Suite mehrfach und führt eine Flake-Liste, die über die Quarantäne entscheidet.
9. **Zuschnitt:** eigener Branch `feature/ci-tempo` von main, eigener PR; Tickets infrastructure/18, infrastructure/19, infrastructure/20, infrastructure/21, testing/61, testing/62.
