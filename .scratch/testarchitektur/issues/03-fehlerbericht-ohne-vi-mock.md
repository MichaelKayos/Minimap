# 03: `reportError` in Tests ohne `vi.mock`

**What to build:** Die 28 Testdateien, die `src/renderer/src/errors/report-error` mit `vi.mock` ersetzen, nutzen stattdessen die vorhandene Naht `sendErrorsTo` oder eine gemeinsame Hilfe, die Berichte sammelt und die Konsole still hält.

**Type:** task

**Status:** needs-triage

## Befund

- `tests/unit/renderer/src/components/git-bar/GitBar.test.ts:16` und 27 weitere Dateien (vor allem unter `tests/unit/renderer/src/components/`): `vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))`. Es ist das häufigste Ziel von `vi.mock` im Repository.
- `src/renderer/src/errors/report-error.ts:38`: `sendErrorsTo(send)` setzt schon heute, wohin Berichte gehen; `reportError` (`:43`) schreibt außerdem nach `console.error`.
- Warum es stört: Der Mock hängt am Modulpfad und bricht bei jedem Umzug; er ersetzt das ganze Modul, obwohl nur die Konsole stören würde. Nur wenige Dateien prüfen den Aufruf überhaupt.

## Abnahmekriterien

- [ ] Kein Test unter `tests/` ersetzt `report-error` mit `vi.mock`.
  - Prüfung: standard · Suche nach `vi.mock(` mit `report-error` ergibt keinen Treffer · manual
- [ ] Tests, die einen Fehlerbericht erwarten, prüfen ihn über die gemeinsame Hilfe (Operation und Fehler), nicht über einen Spion am Modul.
  - Prüfung: standard · Stichprobe von drei umgestellten Dateien zeigt die Hilfe · manual
- [ ] Die Hilfe steht in `docs/architecture.md` bei den Hilfen der Tests oder im Abschnitt „Unit- und Komponententests“ von `docs/electron-testing.md`.
  - Prüfung: standard · Inhalt verglichen · manual

## Comments
