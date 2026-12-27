# 60: E2E „graut die offene Session aus und lässt sie nicht ziehen“ schwankt auf macOS

**Früher:** `sessions/39`, davor `session-app/57`

**What to build:** Der E2E-Fall „graut die offene Session aus und lässt sie nicht ziehen“ scheiterte in CI unter macOS an `tests/e2e/minimap.e2e.mjs:4907`: Nach dem Ziehen der ausgegrauten Karte an den rechten Rand existiert die Ablagezone doch („Expected: not exist, Received: exist“).

**Type:** bug

**Status:** needs-triage

## Was passiert

Der E2E-Fall „graut die offene Session aus und lässt sie nicht ziehen“ scheiterte in CI unter macOS an `tests/e2e/minimap.e2e.mjs:4907`: Nach dem Ziehen der ausgegrauten Karte an den rechten Rand existiert die Ablagezone doch („Expected: not exist, Received: exist“).

## Was passieren sollte

Eine ausgegraute (`aria-disabled`, `draggable="false"`) Karte im Raster-Popup erzeugt beim Ziehen nie eine Ablagezone, und der Fall ist auf allen Systemen stabil grün.

## Schritte zum Nachstellen

1. CI-Job „Electron (macos)“ auf `feature/ai-workflow-board`, Lauf `47711302848` (Stand `6e170d2`).
2. Der Fall scheitert an Zeile 4907, die anderen 121 sind grün.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Der Fall läuft in CI unter macOS mehrmals hintereinander grün.

## Comments

- Gesehen am 6. Dezember 2026. Beim erneuten Lauf desselben Jobs war dieser Fall grün, dafür scheiterte `testarchitektur/58`. Unklar, ob die App die Zone wirklich zeigt oder der Test eine Zone vom vorigen Fall sieht. Der Fall kam mit `sessions/24` (`bf091c8`); der Code der geteilten Ansicht ist seit `deb4ee2` unverändert, dort war der Fall auf macOS grün.
