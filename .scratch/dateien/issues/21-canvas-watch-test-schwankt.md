# 21: Unit-Test „meldet höchstens 50 Dateien“ schwankt unter Last

**Früher:** `session-app/56`

**What to build:** Der Unit-Test `watchCanvasFiles > meldet höchstens 50 Dateien` in `src/main/explorer/canvas-watch.test.ts` scheitert unter Last mit „expected [] to have a length of 1 but got +0“: Die erwartete Meldung kommt nicht rechtzeitig.

**Type:** bug

**Status:** needs-triage

## Was passiert

Der Unit-Test `watchCanvasFiles > meldet höchstens 50 Dateien` in `src/main/explorer/canvas-watch.test.ts` scheitert unter Last mit „expected [] to have a length of 1 but got +0“: Die erwartete Meldung kommt nicht rechtzeitig.

## Was passieren sollte

Der Test wartet auf die Meldung, statt sie nach fester Zeit zu erwarten, und ist unabhängig von der Last grün.

## Schritte zum Nachstellen

1. Unter Windows 11 `npm test` ausführen, oder `npx vitest run src/main/explorer/canvas-watch.test.ts` während andere Tests laufen.
2. Der Fall scheitert an `canvas-watch.test.ts:96`.

## Abnahmekriterien

- [ ] Ein Test stellt den Fehler nach und läuft nach der Behebung durch.
- [ ] Der Fall läuft unter Windows zehnmal hintereinander grün, einzeln und im Gesamtlauf von `npm test`.

## Comments

- Gesehen am 6. und 7. Dezember 2026 unter Windows 11 auf `feature/ai-workflow-board` in jedem Gesamtlauf von `npm test`, einzeln in einem von drei Läufen. Der Wächter kam mit `cf1a793` („Canvas: Wächter, Vertrag und Route“); einen eigenen Feature-Ordner für die Canvas-Vorschau gibt es nicht, deshalb steht das Ticket hier beim Explorer.
