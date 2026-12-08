# 83: E2E-Treiberschicht

**What to build:** E2E-Fälle greifen nicht mehr selbst in den Hauptprozess. Sie rufen einen Treiber (`host.menu`, `host.clipboard`, `host.mockDialog`, …), der die heutigen 84 `main(...)`-Aufrufe und 8 `mockMain`-Stellen kapselt. Bei einem anderen Backend wird nur der Treiber neu geschrieben.

**Type:** task

**Status:** ready-for-agent

Bezug: [Review](../../../docs/review/tauri-readiness.md), Abschnitt G2. Plan: [Tauri-Bereitschaft](../specs/tauri-readiness.md).

## Entwurf

- `tests/e2e/support/driver.mjs` mit `host.menu(label)`, `host.contextMenu()`, `host.clipboard.read/write/clear`, `host.mockDialog(...)`, `host.mockShell(...)`, `host.window.size/title/focus/close`, `host.language`, `host.paths`, `host.quit`.
- Verteilung heute (nach Stichworten): etwa 26 Aufrufe für native Menüs, 21 für die Zwischenablage, 17 für Fenster, 6 für `MINIMAP_LANGUAGE`, 5 für `app.getPath`, 4 für `app.quit`, 11 sonstige.
- Mechanisch umstellen: `minimap.e2e.mjs`, `session-baum.e2e.mjs`, `real/start.e2e.mjs`, `sprache/*.e2e.mjs`. `main`, `mockMain` und `electronApp` werden nicht mehr an die Fälle exportiert.
- Kein Fall ändert, was er prüft.

## Dateien

- `tests/e2e/support/driver.mjs` (neu), `tests/e2e/support/harness.mjs`
- die E2E-Dateien
- `tests/lint/` (Regel), `docs/electron-testing.md`

## Risiken

- `codebase-quality/56` (needs-triage) will dieselbe Datei kürzen: vorher abgleichen, sonst gibt es Konflikte.
- Braucht einen vollen E2E-Lauf.

## Abnahmekriterien

- [ ] Kein E2E-Fall ruft `main(`, `mockMain(` oder `electronApp(`; ein Test in `tests/lint/` erzwingt das.
- [ ] `npm run test:e2e` grün, alle Stufen; die Zahl der Fälle ist dieselbe wie vorher und steht unter „Comments“.
- [ ] `npm run check` grün.

## Comments
