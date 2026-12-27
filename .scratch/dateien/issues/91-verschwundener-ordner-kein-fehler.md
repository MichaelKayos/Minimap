# 91: Ein Ordner, der beim Lesen verschwindet, gilt als Fehler

**What to build:** Verschwindet ein Ordner zwischen Auflösen und Lesen, protokolliert der Explorer „Lesen von …: missing“ als `error` (`src/main/explorer/watch.ts:164`).

**Type:** bug

**Status:** needs-triage

## Was passiert

Verschwindet ein Ordner zwischen Auflösen und Lesen, protokolliert der Explorer „Lesen von …: missing“ als `error` (`src/main/explorer/watch.ts:164`).

## Was passieren sollte

`missing` ist ein erwarteter Grund: kein Eintrag der Stufe `error`, der Ordner verschwindet still aus dem Baum.

Gefunden mit der Fehlerregel der E2E-Journeys ([testarchitektur/75](../../testarchitektur/issues/75-unerwartete-fehler-lassen-journey-scheitern.md)); aufgetreten unter macOS im Flake-Lauf 50009872152.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und ist nach dem Fix grün.
  - Prüfung: standard · manual
- [ ] Die Erlaubnis `allowMainError` in `jobs/10-etwas-finden/datei-nach-namen-oeffnen.e2e.mjs` und `jobs/12-nichts-verlieren/ungespeichertes-beim-schliessen.e2e.mjs` ist entfernt, und die Journey bleibt grün.
  - Prüfung: standard · `node tests/e2e/run.mjs --files=datei-nach-namen,ungespeichertes` · manual

## Comments
