# 106: E2E-Treiber vollenden: kein `cdp`, keine Electron-Griffe im Geschirr, `host` mit Typen

**What to build:** Nach `83` rufen die Spezifikationen kein `main(…)` mehr auf, aber 23-mal `cdp(…)` direkt, und das Geschirr greift weiter in Electron (`dialog`, `clipboard`). Der Treiber bekommt die fehlenden Befehle und eine getippte Beschreibung: Das ist die Schnittstelle, die ein Treiber für Tauri erfüllen muss.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/foundation-review.md), Abschnitt 6.3. Plan: [Fundament](../specs/fundament.md), Welle 1.

## Entwurf

- `cdp` hinter `host.viewport.set/clear` und `host.media.emulate` (Playwright `setViewportSize`, `emulateMedia`); alle 23 Aufrufe in `tests/e2e/minimap.e2e.mjs` umstellen.
- `tests/lint/e2e-treiber.test.ts:18`: auch `cdp(` und Namespace-Importe des Geschirrs verbieten; `electronApp` nicht mehr exportieren (`support/harness.mjs:98`).
- Rest von `84`: `support/harness.mjs:69,527-529` ersetzt `electron.dialog.showMessageBox`, `driver.mjs:197-199` nutzt `electron.clipboard`. Über die Host-Ports des E2E-Einstiegs (`tests/fakes/`) führen.
- `host` in einer `.d.ts` beschreiben und die `.mjs`-Dateien unter `tests/e2e/` mit `checkJs` prüfen.

## Abnahmekriterien

- [ ] Keine Spezifikation ruft `cdp(` auf; der Lint-Test hält das.
- [ ] Das Geschirr importiert `dialog` und `clipboard` nicht mehr aus `electron`.
- [ ] `npm run typecheck` prüft `tests/e2e/**/*.mjs` gegen `host.d.ts`.
- [ ] `npm run test:e2e` ist grün (alle Stufen, unter Linux).
- [ ] `npm run check` grün.

## Comments

- 2026-12-08, angelegt aus dem Review `docs/review/foundation-review.md`, Abschnitt 6.3.
