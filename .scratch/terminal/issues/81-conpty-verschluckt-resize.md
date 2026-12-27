# 81: ConPTY verschluckt Größenänderungen unter Last

**What to build:** Unter Windows protokolliert der Hauptprozess unter Last „ConPTY-Helfer: verschluckte Fehler: resize 1“ (`src/main/adapters/node-pty/win32/pty.ts:182`), in 3 von 5 Durchgängen von `ausgabe-der-shell-nutzen`.

**Type:** bug

**Status:** needs-triage

## Was passiert

Unter Windows protokolliert der Hauptprozess unter Last „ConPTY-Helfer: verschluckte Fehler: resize 1“ (`src/main/adapters/node-pty/win32/pty.ts:182`), in 3 von 5 Durchgängen von `ausgabe-der-shell-nutzen`.

## Was passieren sollte

Eine Größenänderung kommt an oder wird ohne Fehlerprotokoll verworfen, wenn die Shell schon endet; die Ursache ist geklärt.

Gefunden mit der Fehlerregel der E2E-Journeys ([testarchitektur/75](../../testarchitektur/issues/75-unerwartete-fehler-lassen-journey-scheitern.md)); Flake-Lauf 50009872152 (Windows).

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und ist nach dem Fix grün.
  - Prüfung: standard · manual
- [ ] Die Erlaubnis `allowMainError` in `jobs/11-eine-shell-nutzen/ausgabe-der-shell-nutzen.e2e.mjs` ist entfernt, und die Journey bleibt grün.
  - Prüfung: standard · `node tests/e2e/run.mjs --files=ausgabe-der-shell` · manual

## Comments
