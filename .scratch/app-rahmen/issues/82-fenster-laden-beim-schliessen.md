# 82: Fenster laden scheitert, wenn das Fenster beim Laden schließt

**What to build:** Schließt ein Fenster, während es noch lädt, protokolliert der Hauptprozess „Fenster laden: ERR_FAILED (-2)“ als Fehler (`src/main/adapters/electron/windows.ts:187`).

**Type:** bug

**Status:** needs-triage

## Was passiert

Schließt ein Fenster, während es noch lädt, protokolliert der Hauptprozess „Fenster laden: ERR_FAILED (-2)“ als Fehler (`src/main/adapters/electron/windows.ts:187`).

## Was passieren sollte

Ein Abbruch durch Schließen ist kein Fehler: kein Eintrag der Stufe `error`.

Gefunden mit der Fehlerregel der E2E-Journeys ([testarchitektur/75](../../testarchitektur/issues/75-unerwartete-fehler-lassen-journey-scheitern.md)); Flake-Lauf 50009872152 (Linux, ein Fall).

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und ist nach dem Fix grün.
  - Prüfung: standard · manual
- [ ] Die Erlaubnis `allowMainError` in `jobs/16-minimap-einstellen/knopf-schliessen-beendet.e2e.mjs` ist entfernt, und die Journey bleibt grün.
  - Prüfung: standard · `node tests/e2e/run.mjs --files=16` · manual

## Comments
