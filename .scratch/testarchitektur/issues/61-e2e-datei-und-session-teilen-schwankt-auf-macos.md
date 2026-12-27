# 61: E2E „teilt Datei + Session …“ schwankt auf macOS

**Früher:** `sessions/41`

**What to build:** Der E2E-Fall „teilt Datei + Session und öffnet eine Session außerhalb des Hintergrunds als Leseansicht“ (Block `Session aus dem Raster-Popup daneben ziehen`, `tests/e2e/minimap.e2e.mjs:5475`) scheiterte in CI unter macOS: Nach dem Ziehen der Karte an den linken Rand erscheint die zweite Hälfte nicht („Expect $(`.second-half`) to be displayed“, „Received: not displayed“).

**Type:** bug

**Status:** needs-triage

## Was passiert

Bei offener Datei-Vorschau (README.md) zieht der Test im Raster-Popup die Karte von Session 3 an den linken Rand und lässt los (`dragCardToEdge(3, 'left')`, `release()`). Danach wartet `expect(secondHalf()).toBeDisplayed()` vergeblich: Die geteilte Ansicht mit Datei und Session entsteht nicht.

## Was passieren sollte

Das Ziehen an den Rand teilt die Ansicht immer: links die Session, rechts die Datei. Der Fall ist auf allen Systemen stabil grün.

## Schritte zum Nachstellen

1. CI-Job „Electron (macos)“ auf `feature/ai-workflow-board` am Stand `f8ae047` (7. Dezember 2026).
2. Der Fall scheitert, die anderen 128 sind grün. Windows war am selben Stand grün.

## Abnahmekriterien

- [ ] Die Ursache ist bekannt: das Ziehen kommt in der App nicht an (Ablagezone fehlt beim Loslassen) oder die Ansicht teilt sich zu spät.
- [ ] Der Fall läuft in CI unter macOS mehrmals hintereinander grün.

## Comments

- Gesehen am 7. Dezember 2026 beim Auto-fix von PR 17; der fehlgeschlagene Job wurde neu gestartet. Nicht verwandt mit den Änderungen am Workflow-Board.
- Verwandt: `testarchitektur/60` scheitert im selben Block auf macOS beim Ziehen einer ausgegrauten Karte. Möglicherweise eine gemeinsame Ursache im Ziehen per WebDriver unter macOS.
