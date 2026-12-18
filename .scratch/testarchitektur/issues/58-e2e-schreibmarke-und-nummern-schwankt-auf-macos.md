# 58: E2E „hält die Schreibmarke … und die Nummern auf Höhe der Zeilen“ schwankt auf macOS

**Früher:** `dateien/22`, davor `session-app/58`

**What to build:** Der E2E-Fall „hält die Schreibmarke beim Tippen im sichtbaren Teil und die Nummern auf Höhe der Zeilen“ scheiterte in CI unter macOS an `tests/e2e/minimap.e2e.mjs:3206`: Textfeld und Darstellung des Editors sind 44 px verschieden hoch statt höchstens 2.

**Type:** bug

**Status:** needs-triage

## Was passiert

Der E2E-Fall „hält die Schreibmarke beim Tippen im sichtbaren Teil und die Nummern auf Höhe der Zeilen“ scheiterte in CI unter macOS an `tests/e2e/minimap.e2e.mjs:3206`: Textfeld und Darstellung des Editors sind 44 px verschieden hoch statt höchstens 2.

## Was passieren sollte

`.file-preview textarea` (scrollHeight) und `.file-preview .layer` sind beim Bearbeiten gleich hoch, damit Zeilennummern neben ihren Zeilen stehen. Kommt der Unterschied nur vom Zeitpunkt der Messung, wartet der Test, bis beide stehen.

## Schritte zum Nachstellen

1. CI-Job „Electron (macos)“ auf `feature/ai-workflow-board`, erneuter Lauf von `47711302848` (Stand `6e170d2`).
2. Der Fall scheitert mit „Expected: <= 2, Received: 44“, die anderen 121 sind grün.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Der Fall läuft in CI unter macOS mehrmals hintereinander grün.

## Comments

- Gesehen am 6. Dezember 2026 im erneuten Lauf, im ersten Lauf desselben Stands war der Fall grün. 44 px sind etwa zwei Zeilen: Möglich ist, dass die Darstellung die zuletzt getippten Zeilen noch nicht gezeichnet hat. Der Fall kam mit den Tickets 52 bis 55 (`d69c583`).
- 2026-12-12, Abgleich mit `origin/main` (`324d9e2c`): `c3f579c6` lässt den Fall auf höchstens 2 px Höhenunterschied zwischen Textfeld und Darstellung warten. Der [E2E-Fall](../../../tests/e2e/fake/11-datei-bearbeiten.e2e.mjs) prüft weiterhin die letzte Zeilennummer und den sichtbaren Cursor. Der Nachweis mehrerer grüner macOS-CI-Läufe steht aus.
